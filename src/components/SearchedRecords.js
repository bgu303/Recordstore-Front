import { useState, useEffect, useRef } from 'react';
import { Button } from '@mui/material';
import { AgGridReact } from 'ag-grid-react';
import "ag-grid-community/styles/ag-grid.css";
import 'ag-grid-community/styles/ag-theme-material.css';
import InsertPhotoIcon from '@mui/icons-material/InsertPhoto';
import CircularProgress from '@mui/material/CircularProgress';
import { Link, useLocation, useNavigate } from 'react-router-dom';

import { addRecordToShoppingCart } from './Shoppingcartutils';
import { parseGridPageIndex, SEARCH_MENU_ICON } from './RecordGridUtils';
import '../styling/Records.css';

const getInitialSearchedRecordsState = location => {
    const searchedRecordsState = location.state?.searchedRecordsState;
    const pageFromUrl = parseGridPageIndex(new URLSearchParams(location.search).get("page"));
    if (pageFromUrl !== null) {
        return { ...(searchedRecordsState || {}), currentPage: pageFromUrl };
    }
    return searchedRecordsState || null;
};

const getSearchNavigationState = (pathname, search, gridApi) => ({
    from: `${pathname}${search}`,
    searchedRecordsState: {
        filterModel: gridApi ? gridApi.getFilterModel() : {},
        scrollTop: window.scrollY,
        currentPage: gridApi ? gridApi.paginationGetCurrentPage() : 0
    }
});

const scheduleViewRestore = (api, pendingViewRestoreRef, viewRestoreTimeoutRef) => {
    const searchedRecordsState = pendingViewRestoreRef.current;
    if (!searchedRecordsState || !api || api.getAllDisplayedColumns().length === 0) {
        return;
    }

    if (viewRestoreTimeoutRef.current !== null) {
        clearTimeout(viewRestoreTimeoutRef.current);
    }
    viewRestoreTimeoutRef.current = setTimeout(() => {
        if (typeof searchedRecordsState.currentPage === "number") {
            const lastPage = Math.max(api.paginationGetTotalPages() - 1, 0);
            api.paginationGoToPage(Math.min(searchedRecordsState.currentPage, lastPage));
        }
        if (typeof searchedRecordsState.scrollTop === "number" && Number.isFinite(searchedRecordsState.scrollTop)) {
            window.scrollTo(0, searchedRecordsState.scrollTop);
        }
        pendingViewRestoreRef.current = null;
        viewRestoreTimeoutRef.current = null;
    }, 50);
};

function SearchedRecords({ searchResults, loggedInUser, showShoppingcart }) {

    const navigate = useNavigate();
    const navigateRef = useRef(navigate);
    navigateRef.current = navigate;
    const location = useLocation();
    const locationRef = useRef(location);
    locationRef.current = location;
    const gridApiRef = useRef(null);
    const pendingViewRestoreRef = useRef(getInitialSearchedRecordsState(location));
    const viewRestoreTimeoutRef = useRef(null);
    const [columnDefinitions, setColumnDefinitions] = useState([]);
    const [isGridReady, setIsGridReady] = useState(false);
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
                        <Link
                            className="record-list-title-link"
                            to={`/records/${params.data.id}`}
                            state={getSearchNavigationState(locationRef.current.pathname, locationRef.current.search, gridApiRef.current)}
                            onClick={event => {
                                if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
                                    return;
                                }
                                event.preventDefault();
                                navigateRef.current(`/records/${params.data.id}`, {
                                    state: getSearchNavigationState(locationRef.current.pathname, locationRef.current.search, gridApiRef.current)
                                });
                            }}
                        >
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
                    hide: localStorage.getItem("loggedInUserRole") === "ADMIN"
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
        suppressMenuHide: true,
        pagination: true,
        paginationPageSize: 1000,
        icons: {
            menu: SEARCH_MENU_ICON,
            menuAlt: SEARCH_MENU_ICON
        }
    };

    useEffect(() => {
        const api = gridApiRef.current;
        const searchedRecordsState = pendingViewRestoreRef.current;
        if (!isGridReady || !api || columnDefinitions.length === 0) {
            return;
        }

        let filterModel = searchedRecordsState?.filterModel;
        const serializedFilterModel = new URLSearchParams(locationRef.current.search).get("filters");
        if (serializedFilterModel) {
            try {
                const parsedFilterModel = JSON.parse(serializedFilterModel);
                if (!parsedFilterModel || typeof parsedFilterModel !== "object" || Array.isArray(parsedFilterModel)) {
                    throw new Error("The search filter query parameter must contain an object.");
                }
                filterModel = parsedFilterModel;
            } catch (error) {
                console.error("Failed to restore search filters from the URL:", error);
            }
        }
        if (filterModel) {
            api.setFilterModel(filterModel);
        }
        if (searchedRecordsState) {
            scheduleViewRestore(api, pendingViewRestoreRef, viewRestoreTimeoutRef);
        }
    }, [columnDefinitions, isGridReady]);

    useEffect(() => () => {
        if (viewRestoreTimeoutRef.current !== null) {
            clearTimeout(viewRestoreTimeoutRef.current);
        }
    }, []);

    return (
        <main className="recordsPage searchedRecordsPage">
            <h1 className="recordsPageTitle">Haun tulokset</h1>
            <div style={{ width: "95%", margin: "auto" }}>
                {searchResults && searchResults.length > 0 ? (
                    <div className="ag-theme-material trainings recordsGrid" style={{ height: "750px" }}>
                        <AgGridReact
                            reactiveCustomComponents
                            rowData={searchResults}
                            columnDefs={simplifiedColumnDefinitions}
                            rowClass="record-clickable-row"
                            domLayout="autoHeight"
                            getRowHeight={() => 35}
                            localeText={finnishTranslations}
                            onGridReady={event => {
                                gridApiRef.current = event.api;
                                setIsGridReady(true);
                            }}
                            onModelUpdated={event => scheduleViewRestore(
                                event.api,
                                pendingViewRestoreRef,
                                viewRestoreTimeoutRef
                            )}
                            onRowClicked={event => {
                                if (event.event.target instanceof Element && event.event.target.closest("button, a, [data-record-action], .discogsLink")) {
                                    return;
                                }
                                navigateRef.current(`/records/${event.data.id}`, {
                                    state: getSearchNavigationState(locationRef.current.pathname, locationRef.current.search, gridApiRef.current)
                                });
                            }}
                            onPaginationChanged={event => {
                                if (pendingViewRestoreRef.current !== null) {
                                    return;
                                }

                                const currentLocation = locationRef.current;
                                const searchParams = new URLSearchParams(currentLocation.search);
                                const currentPage = event.api.paginationGetCurrentPage();
                                if (currentPage > 0) {
                                    searchParams.set("page", String(currentPage));
                                } else {
                                    searchParams.delete("page");
                                }

                                const queryString = searchParams.toString();
                                const search = queryString ? `?${queryString}` : "";
                                if (search !== currentLocation.search) {
                                    navigateRef.current(
                                        { pathname: currentLocation.pathname, search },
                                        { replace: true, state: currentLocation.state }
                                    );
                                }
                            }}
                            onFilterChanged={event => {
                                const currentLocation = locationRef.current;
                                const searchParams = new URLSearchParams(currentLocation.search);
                                const filterModel = event.api.getFilterModel();
                                if (Object.keys(filterModel).length > 0) {
                                    searchParams.set("filters", JSON.stringify(filterModel));
                                } else {
                                    searchParams.delete("filters");
                                }

                                const queryString = searchParams.toString();
                                const search = queryString ? `?${queryString}` : "";
                                if (search !== currentLocation.search) {
                                    navigateRef.current(
                                        { pathname: currentLocation.pathname, search },
                                        { replace: true, state: currentLocation.state }
                                    );
                                }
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
        </main>
    );
}

export default SearchedRecords;