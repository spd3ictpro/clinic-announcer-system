// Privacy and terms pages: English or Malay, the same choice as the app
(function () {
    let lang = 'en';
    try { if (localStorage.getItem('clinicLanguage') === 'ms') lang = 'ms'; } catch (e) { /* storage unavailable */ }
    const button = document.getElementById('lang-btn');
    const show = () => {
        document.documentElement.lang = lang;
        document.querySelectorAll('article[lang]').forEach(el => { el.hidden = el.lang !== lang; });
        document.querySelectorAll('[data-en]').forEach(el => { el.textContent = el.dataset[lang]; });
        document.title = `${document.querySelector('h1').textContent} - ${lang === 'ms' ? 'Sistem Panggilan Klinik' : 'Clinic Calling System'}`;
        button.textContent = lang === 'en' ? 'BM' : 'EN';
    };
    button.addEventListener('click', () => {
        lang = lang === 'en' ? 'ms' : 'en';
        try { localStorage.setItem('clinicLanguage', lang); } catch (e) { /* ignore */ }
        show();
    });
    show();
})();
