import { useState, useEffect } from 'react';
import { Button } from '@mui/material';
import { AgGridReact } from 'ag-grid-react';
import "ag-grid-community/styles/ag-grid.css";
import 'ag-grid-community/styles/ag-theme-material.css';
import InsertPhotoIcon from '@mui/icons-material/InsertPhoto';
import CircularProgress from '@mui/material/CircularProgress';
import { Link, useNavigate } from 'react-router-dom';

import { addRecordToShoppingCart } from './Shoppingcartutils';

function SearchedRecords({ searchResults, loggedInUser, showShoppingcart }) {

    const navigate = useNavigate();
    const [columnDefinitions, setColumnDefinitions] = useState([]);
    const [showPicture, setShowPicture] = useState(false);
    const [discogsImageUrl, setDiscogsImageUrl] = useState("");
    const [isImageLoading, setIsImageLoading] = useState(false);
    const [imageLoadTimeout, setImageLoadTimeout] = useState(false);
    const DISCOGS_API_KEY = process.env.REACT_APP_DISCOGS_API_KEY;

    const handleDiscogsLink = (data) => {
        const discogsSubStr = data.substring(1);
        fetch(`https://api.discogs.com/releases/${discogsSubStr}`, {
            headers: {
                "Authorization": `Discogs token=${DISCOGS_API_KEY}`
            }
        })
            .then(response => {
                if (!response.ok) {
                    return alert("Valitettavasti levyn discogs linkki ei toimi.")
                } else {
                    return response.json();
                }
            })
            .then(responseData => {
                window.open(responseData.uri)
            })
            .catch(error => {
                return alert("Discogs linkki ei toiminnassa.");
            })
    }

    const addToCart = data => addRecordToShoppingCart(
        data,
        showShoppingcart,
        'Koriin lisääminen onnistui!'
    );

    const displayImage = (data) => {
        setShowPicture(true);
        setIsImageLoading(true);
        setImageLoadTimeout(false);

        const discogsId = data.discogs.slice(1);
        const url = `https://api.discogs.com/releases/${discogsId}`;

        fetch(url, {
            method: "GET",
            headers: {
                "Authorization": `Discogs token=${DISCOGS_API_KEY}`
            }
        })
            .then(response => {
                if (!response.ok) {
                    throw new Error("Network response was not ok");
                }
                return response.json();
            })
            .then(data => {
                const imageUrl = data.images && data.images.length > 0 ? data.images[0].uri : null;
                if (imageUrl) {
                    setDiscogsImageUrl(imageUrl);
                    setIsImageLoading(false);
                } else {
                    setIsImageLoading(false);
                    setImageLoadTimeout(true);
                }
            })
            .catch(error => {
                console.error("Fetch error:", error);
                setIsImageLoading(false);
                setImageLoadTimeout(true);
            });
    }

    const closePicture = () => {
        setShowPicture(false);
        setDiscogsImageUrl("");
    }

    useEffect(() => {
        const updateColumnDefinitions = () => {
            const isMobile = window.innerWidth <= 768;

            setColumnDefinitions([
                { field: "artist", headerName: "Artisti", filter: "agTextColumnFilter", suppressMovable: true, width: isMobile ? 190 : undefined, flex: isMobile ? undefined : 2 },
                {
                    field: "title",
                    headerName: "Levyn nimi",
                    filter: "agTextColumnFilter",
                    suppressMovable: true,
                    width: isMobile ? 190 : undefined,
                    flex: isMobile ? undefined : 2,
                    cellRenderer: params => (
                        <Link className="record-list-title-link" to={`/records/${params.data.id}`}>
                            {params.value}
                        </Link>
                    )
                },
                { field: "label", headerName: "Levy-yhtiö", filter: "agTextColumnFilter", suppressMovable: true, width: isMobile ? 190 : undefined, flex: isMobile ? undefined : 2 },
                { field: "year", headerName: "Vuosi", filter: "agTextColumnFilter", suppressMovable: true, width: isMobile ? 120 : undefined, flex: isMobile ? undefined : 1, cellStyle: { textAlign: "center" } },
                { field: "size", headerName: "Form", filter: "agTextColumnFilter", suppressMovable: true, width: isMobile ? 120 : undefined, flex: isMobile ? undefined : 0.8, cellStyle: { textAlign: "center" } },
                { field: "lev", headerName: "Rec", filter: "agTextColumnFilter", suppressMovable: true, width: isMobile ? 120 : undefined, flex: isMobile ? undefined : 0.8, cellStyle: { textAlign: "center" } },
                { field: "kan", headerName: "PS", filter: "agTextColumnFilter", suppressMovable: true, width: isMobile ? 120 : undefined, flex: isMobile ? undefined : 0.8, cellStyle: { textAlign: "center" } },
                { field: "genre", headerName: "Genre", filter: "agTextColumnFilter", suppressMovable: true, width: isMobile ? 120 : undefined, flex: isMobile ? undefined : 1.2, cellStyle: { textAlign: "center" }},
                { field: "price", headerName: "€uro", filter: "agTextColumnFilter", suppressMovable: true, cellStyle: { textAlign: "right" }, width: isMobile ? 100 : undefined, flex: isMobile ? undefined : 1 },
                {
                    field: "discogs",
                    headerName: "Discogs",
                    filter: "agTextColumnFilter",
                    suppressMovable: true,
                    width: isMobile ? 120 : undefined, flex: isMobile ? undefined : 1.2,
                    cellStyle: { textAlign: "right" },
                    cellRenderer: params => (
                        <div
                            className="discogsLink"
                            onClick={() => handleDiscogsLink(params.data.discogs)}
                        >
                            {params.data.discogs}
                        </div>
                    ),
                },
                {
                    cellRenderer: params => (
                        <div style={{ display: "flex", justifyContent: "center", alignItems: "center", height: "100%" }}>
                            <InsertPhotoIcon
                                data-record-action="true"
                                style={{ cursor: "pointer", color: "#4682B4" }}
                                onClick={() => displayImage(params.data)}
                            />
                        </div>
                    ),
                    width: isMobile ? 80 : 90,
                    suppressMovable: true,
                    hide: !localStorage.getItem("isLoggedIn") || localStorage.getItem("loggedInUserRole") === "ADMIN"
                },
                {
                    cellRenderer: params => <Button size="small" variant="contained" color="success" onClick={() => addToCart(params.data)}>Lisää Koriin</Button>,
                    width: isMobile ? 170 : undefined,
                    flex: isMobile ? undefined : 1.5,
                    suppressMovable: true,
                    hide: !localStorage.getItem("isLoggedIn") || localStorage.getItem("loggedInUserRole") === "ADMIN"
                },
            ])
        }

        updateColumnDefinitions();
        window.addEventListener("resize", updateColumnDefinitions);

        return () => window.removeEventListener("resize", updateColumnDefinitions);
    }, [])

    // Define filter parameters to simplify the search box
    const simpleFilterParams = {
        filterOptions: ["contains"],
        defaultOption: "contains",
        suppressAndOrCondition: true,
    };

    // Apply filter parameters to column definitions
    const simplifiedColumnDefinitions = columnDefinitions.map(colDef => ({
        ...colDef,
        filterParams: simpleFilterParams, // Apply custom filter parameters
    }));

    const finnishTranslations = {
        filterOoo: "Hae...",
    };

    const gridOptions = {
        reactiveCustomComponents: true,
        suppressMenuHide: true
    };

    return (
        <>
            <h1 style={{ textAlign: "center" }}>Haun tulokset</h1>
            <div style={{ width: "95%", margin: "auto" }}>
                {searchResults && searchResults.length > 0 ? (
                    <div className="ag-theme-material trainings" style={{ height: "750px", fontSize: 11, fontWeight: "bold" }}>
                        <AgGridReact
                            reactiveCustomComponents
                            rowData={searchResults}
                            columnDefs={simplifiedColumnDefinitions}
                            rowClass="record-clickable-row"
                            domLayout="autoHeight"
                            getRowHeight={() => 35}
                            localeText={finnishTranslations}
                            onRowClicked={event => {
                                if (event.event.target instanceof Element && event.event.target.closest("button, a, [data-record-action], .discogsLink")) {
                                    return;
                                }
                                navigate(`/records/${event.data.id}`);
                            }}
                            gridOptions={gridOptions}
                        />
                    </div>
                ) : (
                    <h3 style={{ textAlign: "center" }}>Ei hakutuloksia</h3>
                )}
                {showPicture && (
                    <div className="discogsPictureDiv" onClick={closePicture}>
                        <div className="discogsPicture">
                            {isImageLoading ? (
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                    <CircularProgress size={24} style={{ marginRight: '10px' }} />
                                    <p>Ladataan kuvaa...</p>
                                </div>
                            ) : imageLoadTimeout ? (
                                <p>Kuva ei saatavilla.</p>
                            ) : discogsImageUrl ? (
                                <>
                                    <img src={discogsImageUrl} alt="Discogs Release" style={{ maxWidth: "100%", maxHeight: "100%" }} />
                                    <p style={{ fontSize: "0.8em", marginTop: "10px" }}>Huom: Myytävän levyn kunto voi olla eri kuin kuvassa. Katso levyn kuntoluokitus listauksesta.</p>
                                </>
                            ) : (
                                <p>Kuva ei saatavilla.</p>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </>
    );
}

export default SearchedRecords;