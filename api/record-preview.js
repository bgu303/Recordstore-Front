const RECORDS_API_URL = 'https://recordstore-backend-c7d360400245.herokuapp.com';
const SITE_URL = 'https://www.poppimikko.com';

function escapeAttribute(value) {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

function getDescription(record) {
    return [
        record.year && `Vuosi: ${record.year}`,
        record.genre && `Genre: ${record.genre}`,
        record.price !== null && record.price !== undefined && `Hinta: ${record.price} €`,
        'PoppiMikon levykaupasta.'
    ].filter(Boolean).join(' · ');
}

module.exports = async (req, res) => {
    const id = req.query && req.query.id;
    if (typeof id !== 'string' || !/^\d+$/.test(id)) {
        return res.status(400).send('Virheellinen levyn tunniste.');
    }

    try {
        const recordResponse = await fetch(`${RECORDS_API_URL}/records/${encodeURIComponent(id)}`);
        if (recordResponse.status === 404) {
            return res.status(404).send('Levyä ei löytynyt.');
        }
        if (!recordResponse.ok) {
            throw new Error(`Record API request failed (${recordResponse.status})`);
        }

        const record = await recordResponse.json();
        if (!record || typeof record !== 'object') {
            throw new Error('Record API returned invalid data');
        }

        const deploymentHost = process.env.VERCEL_URL || 'www.poppimikko.com';
        const appResponse = await fetch(`https://${deploymentHost}/`);
        if (!appResponse.ok) {
            throw new Error(`App HTML request failed (${appResponse.status})`);
        }

        const title = `${record.artist || ''} - ${record.title || ''} | PoppiMikko`;
        const description = getDescription(record);
        const recordUrl = `${SITE_URL}/records/${encodeURIComponent(id)}`;
        const metadata = [
            `<meta property="og:type" content="website"/>`,
            `<meta property="og:site_name" content="PoppiMikko"/>`,
            `<meta property="og:title" content="${escapeAttribute(title)}"/>`,
            `<meta property="og:description" content="${escapeAttribute(description)}"/>`,
            `<meta property="og:url" content="${recordUrl}"/>`,
            `<meta property="og:image" content="${SITE_URL}/logo512.png"/>`,
            `<meta name="twitter:card" content="summary"/>`,
            `<meta name="twitter:title" content="${escapeAttribute(title)}"/>`,
            `<meta name="twitter:description" content="${escapeAttribute(description)}"/>`
        ].join('');

        const html = (await appResponse.text())
            .replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeAttribute(title)}</title>`)
            .replace(/<meta\s+name="description"[^>]*>/i, `<meta name="description" content="${escapeAttribute(description)}"/>`)
            .replace('</head>', `${metadata}</head>`);

        res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=86400');
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        return res.status(200).send(html);
    } catch (error) {
        console.error('Failed to generate record link preview:', error);
        return res.status(502).send('Levyn esikatselun lataaminen epäonnistui.');
    }
};
