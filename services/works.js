// Usta siyahısında göstərilən son işlər: kartda 3 şəkil üçün hər ustaya ayrıca sorğu getməsin
const LIMIT = 3

// Nümunə profillərin şəkilləri şablondur, siyahıda göstərilmir. Yeni postlar massivin sonundadır.
const latestWorkIds = (master) => (master.isDemo ? [] : (master.posts || []).slice(-LIMIT).reverse().map(String))

function attachWorks(masters, posts) {
    const byId = new Map(posts.map((p) => [String(p._id), { media: p.media, mediaType: p.mediaType, title: p.title }]))
    return masters.map((m) => ({ ...m, works: latestWorkIds(m).map((id) => byId.get(id)).filter(Boolean) }))
}

module.exports = { latestWorkIds, attachWorks }
