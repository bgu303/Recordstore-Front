import { useEffect, useState } from 'react';
import { Button } from '@mui/material';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { BASE_URL } from './Apiconstants';
import { addRecordToShoppingCart } from './Shoppingcartutils';
import '../styling/RecordDetails.css';

const DISCOGS_API_KEY = process.env.REACT_APP_DISCOGS_API_KEY;
const getDiscogsReleaseId = discogsValue => discogsValue.replace(/\D/g, '');

function RecordDetails({ showShoppingcart }) {
    const { id } = useParams();
    const location = useLocation();
    const navigate = useNavigate();
    const [record, setRecord] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState('');
    const [discogsImageUrl, setDiscogsImageUrl] = useState('');
    const [isDiscogsImageLoading, setIsDiscogsImageLoading] = useState(false);
    const [isAddingToCart, setIsAddingToCart] = useState(false);

    useEffect(() => {
        const controller = new AbortController();
        setIsLoading(true);
        setError('');
        setRecord(null);

        fetch(`${BASE_URL}/records/${encodeURIComponent(id)}`, { signal: controller.signal })
            .then(response => {
                if (response.status === 404) {
                    throw new Error('Levyä ei löytynyt.');
                }
                if (!response.ok) {
                    throw new Error('Levyn tietojen lataaminen epäonnistui.');
                }
                return response.json();
            })
            .then(setRecord)
            .catch(fetchError => {
                if (fetchError.name !== 'AbortError') {
                    setError(fetchError.message || 'Levyn tietojen lataaminen epäonnistui.');
                }
            })
            .finally(() => {
                if (!controller.signal.aborted) {
                    setIsLoading(false);
                }
            });

        return () => controller.abort();
    }, [id]);

    useEffect(() => {
        setDiscogsImageUrl('');
        if (!record || !record.discogs || !DISCOGS_API_KEY) {
            setIsDiscogsImageLoading(false);
            return undefined;
        }

        const controller = new AbortController();
        const discogsId = getDiscogsReleaseId(record.discogs);
        if (!discogsId) {
            setIsDiscogsImageLoading(false);
            return undefined;
        }
        setIsDiscogsImageLoading(true);

        fetch(`https://api.discogs.com/releases/${encodeURIComponent(discogsId)}`, {
            headers: {
                Authorization: `Discogs token=${DISCOGS_API_KEY}`
            },
            signal: controller.signal
        })
            .then(response => {
                if (!response.ok) {
                    throw new Error(`Discogs API request failed (${response.status})`);
                }
                return response.json();
            })
            .then(data => {
                setDiscogsImageUrl(data.images && data.images.length > 0 ? data.images[0].uri : '');
            })
            .catch(fetchError => {
                if (fetchError.name !== 'AbortError') {
                    console.error('Failed to load Discogs image:', fetchError);
                }
            })
            .finally(() => {
                if (!controller.signal.aborted) {
                    setIsDiscogsImageLoading(false);
                }
            });

        return () => controller.abort();
    }, [record]);

    const isAdmin = localStorage.getItem('loggedInUserRole') === 'ADMIN';
    const details = record ? [
        ['Artisti', record.artist],
        ['Levyn nimi', record.title],
        ['Levy-yhtiö', record.label],
        ['Vuosi', record.year],
        ['Formaatti', record.size],
        ['Rec', record.lev],
        ['PS', record.kan],
        ['Genre', record.genre],
        ['€uro', record.price],
        ['Discogs', record.discogs],
        ...(isAdmin ? [['Status', record.sold === 0 ? 'Myytävänä' : 'Myyty']] : [])
    ] : [];
    const discogsId = record && record.discogs ? getDiscogsReleaseId(record.discogs) : '';
    const pageTitle = record
        ? `${record.artist} - ${record.title} | PoppiMikko`
        : 'Levy | PoppiMikko';
    const pageDescription = record
        ? [
            `${record.artist} - ${record.title}`,
            record.year && `Vuosi: ${record.year}`,
            record.genre && `Genre: ${record.genre}`,
            `Kunto: levy ${record.lev || '—'}, kansi ${record.kan || '—'}`,
            record.price !== null && record.price !== undefined && `Hinta: ${record.price} €`,
            'PoppiMikon levykaupasta.'
        ].filter(Boolean).join('. ')
        : 'Tutustu PoppiMikon levykaupan levyvalikoimaan.';
    const previousRecordsUrl = typeof location.state?.from === 'string'
        && /^\/(?:records(?:\?.*)?|search(?:\?.*)?)$/.test(location.state.from)
        ? location.state.from
        : '/records';
    const searchedRecordsState = location.state?.searchedRecordsState;
    const previousRecordsScrollTop = location.state?.scrollTop;
    const previousRecordsPage = location.state?.page;
    const hasPreviousRecordsScrollTop = typeof previousRecordsScrollTop === 'number'
        && Number.isFinite(previousRecordsScrollTop)
        && previousRecordsScrollTop >= 0;
    const hasPreviousRecordsPage = Number.isInteger(previousRecordsPage) && previousRecordsPage >= 0;
    const previousRecordsState = previousRecordsUrl.startsWith('/search')
        && searchedRecordsState
        && typeof searchedRecordsState === 'object'
        ? { searchedRecordsState }
        : hasPreviousRecordsScrollTop || hasPreviousRecordsPage
            ? {
                ...(hasPreviousRecordsScrollTop ? { scrollTop: previousRecordsScrollTop } : {}),
                ...(hasPreviousRecordsPage ? { page: previousRecordsPage } : {})
            }
            : null;

    const handleAddToCart = async () => {
        setIsAddingToCart(true);
        let added = false;
        try {
            added = await addRecordToShoppingCart(
                record,
                showShoppingcart,
                `Ostoskoriin lisääminen onnistui!\nArtisti: ${record.artist}\nLevyn nimi: ${record.title}\nFormaatti: ${record.size}\nKannen kunto: ${record.kan}\nLevyn kunto: ${record.lev}\nHinta: ${record.price}`
            );
        } finally {
            setIsAddingToCart(false);
        }
        if (added) {
            navigate(previousRecordsUrl, { state: previousRecordsState });
        }
    };

    return (
        <main className="record-details">
            <Helmet>
                <title>{pageTitle}</title>
                <meta name="description" content={pageDescription} />
            </Helmet>
            <Link
                className="record-details-link record-details-secondary record-details-back"
                to={previousRecordsUrl}
                state={previousRecordsState}
            >
                ← Takaisin levylistaan
            </Link>
            {isLoading ? (
                <p role="status">Ladataan levyn tietoja...</p>
            ) : error ? (
                <p role="alert">{error}</p>
            ) : record ? (
                <article className="record-details-card">
                    <div className="record-details-image">
                        {isDiscogsImageLoading ? (
                            <p role="status">Ladataan Discogs-kuvaa...</p>
                        ) : discogsImageUrl ? (
                            <img src={discogsImageUrl} alt={`${record.artist} - ${record.title}`} />
                        ) : (
                            <p>Kuva ei saatavilla.</p>
                        )}
                        <p className="record-details-image-note">
                            Huom! Kuva on Discogsista, eikä se välttämättä vastaa myytävän levyn todellista kuntoa.
                            Tarkista levyn kunto myytävän levyn tiedoista.
                        </p>
                    </div>
                    <section className="record-details-info">
                        <h1>{record.artist} - {record.title}</h1>
                        <dl>
                            {details.map(([label, value]) => (
                                <div
                                    className={`record-details-row${label === 'Discogs' ? ' record-details-discogs-row' : ''}`}
                                    key={label}
                                >
                                    <dt>{label}</dt>
                                    <dd className={label === 'Discogs' ? 'record-details-discogs-value' : undefined}>
                                        {value === null || value === undefined || value === '' ? '—' : value}
                                        {label === 'Discogs' && discogsId && (
                                            <a
                                                className="record-details-link record-details-secondary record-details-inline-link"
                                                href={`https://www.discogs.com/release/${encodeURIComponent(discogsId)}`}
                                                target="_blank"
                                                rel="noreferrer"
                                            >
                                                Avaa Discogsissa
                                            </a>
                                        )}
                                    </dd>
                                </div>
                            ))}
                        </dl>
                        {!isAdmin && record.sold === 0 && record.is_inshoppingcart === 0 && (
                            <Button
                                variant="contained"
                                color="success"
                                onClick={handleAddToCart}
                                disabled={isAddingToCart}
                            >
                                {isAddingToCart ? 'Lisätään...' : 'Lisää ostoskoriin'}
                            </Button>
                        )}
                    </section>
                </article>
            ) : null}
        </main>
    );
}

export default RecordDetails;
