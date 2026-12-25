const RECORDS_API_URL = 'https://recordstore-backend-c7d360400245.herokuapp.com';
const SITE_URL = 'https://www.poppimikko.com';

module.exports = async (req, res) => {
    if (req.method !== 'GET') {
        res.setHeader('Allow', 'GET');
        return res.status(405).send('Method not allowed.');
    }

    try {
        const response = await fetch(`${RECORDS_API_URL}/records`);
        if (!response.ok) {
            throw new Error(`Record API request failed (${response.status})`);
        }

        const records = await response.json();
        if (!Array.isArray(records)) {
            throw new Error('Record API returned invalid data');
        }

        const availableRecords = records.filter(record =>
            record && record.sold === 0 && record.is_inshoppingcart === 0
        );
        const invalidRecord = availableRecords.find(record =>
            !/^\d+$/.test(String(record.id))
        );
        if (invalidRecord) {
            throw new Error('Record API returned a record with an invalid ID');
        }

        const urls = [
            `${SITE_URL}/`,
            `${SITE_URL}/records`,
            ...availableRecords.map(record => `${SITE_URL}/records/${record.id}`)
        ];
        const sitemap = [
            '<?xml version="1.0" encoding="UTF-8"?>',
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
            ...urls.map(url => `  <url><loc>${url}</loc></url>`),
            '</urlset>'
        ].join('\n');

        res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
        res.setHeader('Content-Type', 'application/xml; charset=utf-8');
        return res.status(200).send(sitemap);
    } catch (error) {
        console.error('Failed to generate sitemap:', error);
        return res.status(502).send('Sitemap generation failed.');
    }
};
