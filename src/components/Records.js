import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { AgGridReact } from 'ag-grid-react';
import "ag-grid-community/styles/ag-grid.css";
import 'ag-grid-community/styles/ag-theme-material.css';
import { Button } from '@mui/material';
import TextField from '@mui/material/TextField';
import '../styling/Records.css'
import InsertPhotoIcon from '@mui/icons-material/InsertPhoto';
import CircularProgress from '@mui/material/CircularProgress';
import EditIcon from '@mui/icons-material/Edit';
import { Helmet } from 'react-helmet-async';
import { Link, useLocation, useNavigate, useNavigationType } from 'react-router-dom';

import { BASE_URL } from './Apiconstants';
import { addRecordToShoppingCart } from './Shoppingcartutils';
import { parseGridPageIndex, SEARCH_MENU_ICON } from './RecordGridUtils';

const simpleFilterParams = {
    filterOptions: ["contains"],
    defaultOption: "contains",
    suppressAndOrCondition: true,
};

const finnishTranslations = {
    filterOoo: "Hae...",
};

const gridOptions = {
    reactiveCustomComponents: true,
    suppressMenuHide: true,
    icons: {
        menu: SEARCH_MENU_ICON,
        menuAlt: SEARCH_MENU_ICON
    },
    pagination: true,
    paginationPageSize: 1000
};

const RECORD_ROW_HEIGHT = 35;
const getRecordRowHeight = () => RECORD_ROW_HEIGHT;
let pendingRecordsScrollRestore = null;

function Records({ isLoggedIn, loggedInUser, onModelChange, showShoppingcart }) {
    const navigate = useNavigate();
    const navigateRef = useRef(navigate);
    navigateRef.current = navigate;
    const location = useLocation();
    const navigationType = useNavigationType();
    const listLocationRef = useRef(location);
    listLocationRef.current = location;
    const gridApiRef = useRef(null);
    const listUrl = `${location.pathname}${location.search}`;
    const initialScrollTop = navigationType === "POP" && pendingRecordsScrollRestore?.url === listUrl
        ? pendingRecordsScrollRestore.scrollTop
        : location.state?.scrollTop;
    const pendingPageRestore = navigationType === "POP" && pendingRecordsScrollRestore?.url === listUrl
        ? pendingRecordsScrollRestore.page
        : location.state?.page;
    const initialPage = parseGridPageIndex(new URLSearchParams(location.search).get("page"))
        ?? parseGridPageIndex(pendingPageRestore);
    const pendingPageRestoreRef = useRef(initialPage);
    const scrollPositionRef = useRef(initialScrollTop);
    const scrollRestorationPendingRef = useRef(typeof initialScrollTop === "number" && Number.isFinite(initialScrollTop) && initialScrollTop > 0);
    const isRestoringScrollRef = useRef(false);
    const scrollRestoreTimeoutRef = useRef(null);
    const scrollCaptureTimeoutRef = useRef(null);
    const [columnDefinitions, setColumnDefinitions] = useState([]);
    const [records, setRecords] = useState([]);
    const token = localStorage.getItem("jwtToken")
    const [showPicture, setShowPicture] = useState(false);
    const [discogsImageUrl, setDiscogsImageUrl] = useState("");
    const [isImageLoading, setIsImageLoading] = useState(false);
    const [imageLoadTimeout, setImageLoadTimeout] = useState(false);
    const [isEditPopupOpen, setIsEditPopupOpen] = useState(false);
    const [editedRecord, setEditedRecord] = useState({});
    const [originalSoldStatus, setOriginalSoldStatus] = useState(null);
    const DISCOGS_API_KEY = process.env.REACT_APP_DISCOGS_API_KEY;

    const getRecords = () => {
        fetch(`${BASE_URL}/records`)
            .then(response => {
                if (response.ok) {
                    return response.json();
                } else {
                    throw new Error("Something went wrong");
                }
            })
            .then(responseData => {
                if (localStorage.getItem("loggedInUserRole") !== "ADMIN") {
                    responseData = responseData.filter(record => record.sold === 0 && record.is_inshoppingcart === 0);
                }
                setRecords(responseData);
            })
            .catch(error => {
                setRecords([]);
            });
    }

    const handleDiscogsLink = (data) => {
        const discogsSubStr = data.substring(1);
        fetch(`https://api.discogs.com/releases/${discogsSubStr}`, {
            headers: {
                "Authorization": `Discogs token=${DISCOGS_API_KEY}`
            }
        })
            .then(response => {
                if (!response.ok) {
                    return alert("Tätä levyä ei tällä hetkellä löydy Discogsista.")
                } else {
                    return response.json();
                }
            })
            .then(responseData => {
                window.open(responseData.uri)
            })
            .catch(error => {
                return alert("Tätä levyä ei tällä hetkellä löydy Discogsista.");
            })
    }

    const deleteRecord = (data) => {
        if (window.confirm("Oletko varma että haluat poistaa levyn?")) {
            fetch(`${BASE_URL}/records/${data.id}`, {
                method: "DELETE",
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            })
                .then(response => {
                    if (response.ok) {
                        getRecords();
                    } else {
                        alert("Jotain meni vikaan.");
                    }
                })
        }
    }

    const editRecord = (record) => {
        setEditedRecord(record);
        setOriginalSoldStatus(record.sold);
        setIsEditPopupOpen(true);
    };

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setEditedRecord((prev) => ({
            ...prev,
            [name]: value
        }));
    };

    const handleEditComplete = (data) => {
        // Ensure "sold" is preserved in the updated record
        const updatedRecord = {
            ...editedRecord,
            sold: originalSoldStatus.sold
        };

        fetch(`${BASE_URL}/records/editrecord`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({ record: updatedRecord })
        })
            .then(response => response.json())
            .then(data => {
                setIsEditPopupOpen(false);
                getRecords();
            })
            .catch(error => {
                console.error("Error updating record: ", error);
            });
    };

    const addToCart = data => addRecordToShoppingCart(
        data,
        showShoppingcart,
        `Ostoskoriin lisääminen onnistui!\nArtisti: ${data.artist}\nLevyn nimi: ${data.title}\nFormaatti: ${data.size}\nKannen kunto: ${data.kan}\nLevyn kunto: ${data.lev}\nHinta: ${data.price}`
    );

    const changeStatus = (data) => {
        //If data.sold === 0, it means that the value is false, and the record hasnt been sold. If data.sold === 1, it means the value is true, and the record has been sold
        let soldStatus = data.sold;
        let recordId = data.id

        if (soldStatus === 0) {
            fetch(`${BASE_URL}/records/updatesoldstatustosold/${recordId}`, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            })
                .then(response => {
                    if (response.ok) {
                        getRecords();
                    } else {
                        console.error("Failed to update sold status");
                    }
                })
                .catch(error => {
                    console.error("Error updating sold status:", error);
                });
        }

        if (soldStatus === 1) {
            fetch(`${BASE_URL}/records/updatesoldstatustonotsold/${recordId}`, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            })
                .then(response => {
                    if (response.ok) {
                        getRecords();
                    } else {
                        console.error("Failed to update sold status");
                    }
                })
                .catch(error => {
                    console.error("Error updating sold status:", error);
                });
        }
    }

    useEffect(() => {
        getRecords();
    }, [isLoggedIn])

    useEffect(() => {
        pendingRecordsScrollRestore = null;
    }, []);

    const restoreListScroll = useCallback(api => {
        const scrollTop = scrollPositionRef.current;
        const canRestoreScroll = typeof scrollTop === "number" && Number.isFinite(scrollTop) && scrollTop >= 0;
        const pageToRestore = pendingPageRestoreRef.current;
        if (!canRestoreScroll && pageToRestore === null) {
            return;
        }

        const rowCount = api.getDisplayedRowCount();
        if (rowCount > 0 || pageToRestore !== null) {
            if (canRestoreScroll && rowCount > 0) {
                isRestoringScrollRef.current = true;
                if (scrollCaptureTimeoutRef.current !== null) {
                    clearTimeout(scrollCaptureTimeoutRef.current);
                }
            }
            if (scrollRestoreTimeoutRef.current !== null) {
                clearTimeout(scrollRestoreTimeoutRef.current);
            }
            scrollRestoreTimeoutRef.current = setTimeout(() => {
                const updatedRowCount = api.getDisplayedRowCount();
                if (pageToRestore !== null) {
                    const lastPage = Math.max(api.paginationGetTotalPages() - 1, 0);
                    api.paginationGoToPage(Math.min(pageToRestore, lastPage));
                    pendingPageRestoreRef.current = null;
                }
                if (canRestoreScroll && updatedRowCount > 0) {
                    const firstRowOnPage = api.paginationGetCurrentPage() * api.paginationGetPageSize();
                    const rowIndex = Math.min(
                        firstRowOnPage + Math.floor(scrollPositionRef.current / RECORD_ROW_HEIGHT),
                        updatedRowCount - 1
                    );
                    api.ensureIndexVisible(rowIndex, "top");
                    scrollRestorationPendingRef.current = false;
                }
                scrollRestoreTimeoutRef.current = null;
                if (canRestoreScroll && updatedRowCount > 0) {
                    scrollCaptureTimeoutRef.current = setTimeout(() => {
                        isRestoringScrollRef.current = false;
                        scrollCaptureTimeoutRef.current = null;
                    }, 100);
                } else {
                    isRestoringScrollRef.current = false;
                }
            }, 50);
        }
    }, []);

    useEffect(() => () => {
        if (scrollRestoreTimeoutRef.current !== null) {
            clearTimeout(scrollRestoreTimeoutRef.current);
        }
        if (scrollCaptureTimeoutRef.current !== null) {
            clearTimeout(scrollCaptureTimeoutRef.current);
        }
    }, []);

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
                    cellClass: "recordTitleCell",
                    cellRenderer: params => (
                        <Link
                            className="record-list-title-link"
                            to={`/records/${params.data.id}`}
                            state={getRecordNavigationState()}
                            onClick={event => {
                                if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
                                    return;
                                }
                                event.preventDefault();
                                const navigationState = getRecordNavigationState();
                                pendingRecordsScrollRestore = {
                                    url: navigationState.from,
                                    scrollTop: navigationState.scrollTop,
                                    page: navigationState.page,
                                };
                                navigateRef.current(`/records/${params.data.id}`, { state: navigationState });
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
                { field: "genre", headerName: "Genre", filter: "agTextColumnFilter", suppressMovable: true, width: isMobile ? 120 : undefined, flex: isMobile ? undefined : 1.2, cellStyle: { textAlign: "center" } },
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
                    headerName: "Kuva",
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
                    flex: isMobile ? 0 : 1.5,
                    suppressMovable: true,
                    cellStyle: { textAlign: "center" },
                    hide: localStorage.getItem("loggedInUserRole") === "ADMIN"
                },
                {
                    cellRenderer: params => <Button size="small" variant="contained" color="error" onClick={() => deleteRecord(params.data)}>Poista</Button>,
                    width: isMobile ? 170 : undefined,
                    flex: isMobile ? 0 : 1.2,
                    suppressMovable: true,
                    cellStyle: { textAlign: "center" },
                    hide: localStorage.getItem("loggedInUserRole") !== "ADMIN"
                },
                {
                    field: "sold", headerName: "Status", filter: "agTextColumnFilter", suppressMovable: true,
                    filterValueGetter: params => params.data.sold === 0 ? "Myytävänä" : "Myyty",
                    width: isMobile ? 150 : undefined,
                    flex: isMobile ? 0 : 1.2,
                    hide: localStorage.getItem("loggedInUserRole") !== "ADMIN",
                    cellRenderer: params => {
                        return params.value === 0 ? "Myytävänä" : "Myyty";
                    }
                },
                {
                    cellRenderer: params => <Button size="small" variant="contained" color="success" onClick={() => changeStatus(params.data)}>Status</Button>,
                    width: isMobile ? 150 : undefined,
                    flex: isMobile ? 0 : 1.2,
                    suppressMovable: true,
                    cellStyle: { textAlign: "center" },
                    hide: localStorage.getItem("loggedInUserRole") !== "ADMIN"
                },
                {
                    cellRenderer: params => (
                        <div style={{ display: "flex", justifyContent: "center", alignItems: "center", height: "100%" }}>
                            <EditIcon
                                data-record-action="true"
                                style={{ cursor: "pointer", color: "#4682B4" }}
                                onClick={() => editRecord(params.data)}
                            />
                        </div>
                    ),
                    width: isMobile ? 80 : 90,
                    suppressMovable: true,
                    hide: localStorage.getItem("loggedInUserRole") !== "ADMIN"
                },
            ]);
        };

        updateColumnDefinitions();
        window.addEventListener("resize", updateColumnDefinitions);

        return () => window.removeEventListener("resize", updateColumnDefinitions);
    }, []);

    const closePicture = () => {
        setShowPicture(false);
        setDiscogsImageUrl("");
    }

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

    // Apply filter parameters to column definitions
    const simplifiedColumnDefinitions = useMemo(() => columnDefinitions.map(colDef => ({
        ...colDef,
        filterParams: simpleFilterParams,
    })), [columnDefinitions]);

    const getRecordNavigationState = () => ({
        from: `${listLocationRef.current.pathname}${listLocationRef.current.search}`,
        scrollTop: gridApiRef.current ? gridApiRef.current.getVerticalPixelRange().top : scrollPositionRef.current || 0,
        page: gridApiRef.current
            ? gridApiRef.current.paginationGetCurrentPage()
            : parseGridPageIndex(new URLSearchParams(listLocationRef.current.search).get("page")) || 0,
    });

    const openRecord = recordId => {
        const navigationState = getRecordNavigationState();
        pendingRecordsScrollRestore = {
            url: navigationState.from,
            scrollTop: navigationState.scrollTop,
            page: navigationState.page,
        };
        navigate(`/records/${recordId}`, { state: navigationState });
    };

    return (
        <>
            <Helmet>
                <title>PoppiMikon Levylista</title>
                <meta
                    name="description"
                    content="PoppiMikon levylista ja verkkokauppa. Myynnissä vinyylit, LP-levyt ja CD:t. Rock, jazz, pop ja punk – toimitus kaikkialle Suomeen."
                />
            </Helmet>
            <main className="recordsPage">
                <header className="recordsPageIntro">
                    <h1 className="recordsPageTitle">PoppiMikon levylista</h1>
                    <p className="recordsPageDescription">
                        PoppiMikon levylistasta löydät myynnissä olevat vinyylit,
                        LP-levyt, singlet ja CD:t. Valikoimassa on musiikkia eri genreistä, kuten rock/pop,
                        alter, suomalaista musiikkia ja paljon muuta!
                    </p>
                    <div className="recordsPageGuidance">
                        <p>Jokaisen sarakkeen voi järjestää aakkosjärjestykseen klikkaamalla sarakkeen otsikkoa.<br />Sarakkeiden kokoa voi muuttaa tarttumalla hiirellä otsikko sarakkeen reunasta.</p>
                        <p>Levylistasta voi hakea yhdellä tai useammalla sarakkeella klikkaamalla sarakeotsikon haku-menua.</p>
                    </div>
                </header>
            <div className="ag-theme-material trainings recordsGrid" style={{ width: "95%", margin: "auto" }}>
                <AgGridReact
                    reactiveCustomComponents
                    rowData={records}
                    columnDefs={simplifiedColumnDefinitions}
                    rowClass="record-clickable-row"
                    localeText={finnishTranslations}
                    getRowHeight={getRecordRowHeight}
                    onRowClicked={event => {
                        if (event.event.target instanceof Element && event.event.target.closest("button, a, [data-record-action], .discogsLink")) {
                            return;
                        }
                        openRecord(event.data.id);
                    }}
                    onGridReady={event => {
                        gridApiRef.current = event.api;
                        const serializedFilterModel = new URLSearchParams(location.search).get("filters");
                        if (serializedFilterModel) {
                            try {
                                const filterModel = JSON.parse(serializedFilterModel);
                                if (!filterModel || typeof filterModel !== "object" || Array.isArray(filterModel)) {
                                    throw new Error("The records filter query parameter must contain an object.");
                                }
                                event.api.setFilterModel(filterModel);
                            } catch (error) {
                                console.error("Failed to restore records filters from the URL:", error);
                            }
                        }
                    }}
                    onModelUpdated={event => restoreListScroll(event.api)}
                    onBodyScroll={event => {
                        if (event.direction === "vertical" && !isRestoringScrollRef.current && !scrollRestorationPendingRef.current) {
                            scrollPositionRef.current = event.top;
                        }
                    }}
                    onFilterChanged={event => {
                        const currentLocation = listLocationRef.current;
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
                            navigate(
                                { pathname: currentLocation.pathname, search },
                                { replace: true, state: currentLocation.state }
                            );
                        }
                    }}
                    onPaginationChanged={event => {
                        if (pendingPageRestoreRef.current !== null) {
                            return;
                        }

                        const currentLocation = listLocationRef.current;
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
                            navigate(
                                { pathname: currentLocation.pathname, search },
                                { replace: true, state: currentLocation.state }
                            );
                        }
                    }}
                    gridOptions={gridOptions}
                />
            </div>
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
            {isEditPopupOpen && (
                <div className="popup-overlay">
                    <div className="popup-inner">
                        <h2>Muokkaa levyä</h2>
                        <form>
                            <TextField
                                label="Artisti"
                                name="artist"
                                value={editedRecord.artist || ''}
                                onChange={handleInputChange}
                                margin="normal"
                                size="small"
                                fullWidth
                            />
                            <TextField
                                label="Levyn nimi"
                                name="title"
                                value={editedRecord.title || ''}
                                onChange={handleInputChange}
                                margin="normal"
                                size="small"
                                fullWidth
                            />
                            <TextField
                                label="Levy-yhtiö"
                                name="label"
                                value={editedRecord.label || ''}
                                onChange={handleInputChange}
                                margin="normal"
                                size="small"
                                fullWidth
                            />
                            <TextField
                                label="Vuosi"
                                name="year"
                                type="number"
                                value={editedRecord.year || ''}
                                onChange={handleInputChange}
                                margin="normal"
                                size="small"
                                fullWidth
                            />
                            <TextField
                                label="Formaatti"
                                name="size"
                                value={editedRecord.size || ''}
                                onChange={handleInputChange}
                                margin="normal"
                                size="small"
                                fullWidth
                            />
                            <TextField
                                label="Rec"
                                name="lev"
                                value={editedRecord.lev || ''}
                                onChange={handleInputChange}
                                margin="normal"
                                size="small"
                                fullWidth
                            />
                            <TextField
                                label="PS"
                                name="kan"
                                value={editedRecord.kan || ''}
                                onChange={handleInputChange}
                                margin="normal"
                                size="small"
                                fullWidth
                            />
                            <TextField
                                label="Discogs"
                                name="discogs"
                                value={editedRecord.discogs || ''}
                                onChange={handleInputChange}
                                margin="normal"
                                size="small"
                                fullWidth
                            />
                            <TextField
                                label="Genre"
                                name="genre"
                                value={editedRecord.genre || ''}
                                onChange={handleInputChange}
                                margin="normal"
                                size="small"
                                fullWidth
                            />
                            <TextField
                                label="€uro"
                                name="price"
                                type="number"
                                value={editedRecord.price || ''}
                                onChange={handleInputChange}
                                margin="normal"
                                size="small"
                                fullWidth
                            />
                            <TextField
                                label="Hyllypaikka"
                                name="shelf_space"
                                value={editedRecord.shelf_space || ''}
                                onChange={handleInputChange}
                                margin="normal"
                                size="small"
                                fullWidth
                            />
                        </form>
                        <div className="popup-buttons">
                            <Button variant="contained" color="success" onClick={handleEditComplete}>
                                Valmis
                            </Button>
                            <Button variant="contained" color="error" onClick={() => setIsEditPopupOpen(false)}>
                                Peruuta
                            </Button>
                        </div>
                    </div>
                </div>
            )}
            </main>
        </>
    );
}

export default Records;
