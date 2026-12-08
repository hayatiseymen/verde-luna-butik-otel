// 0. Supabase Veritabanı Bağlantısı
const SUPABASE_URL = 'https://rbukdfauyoydwrivztyd.supabase.co';
const SUPABASE_KEY = 'sb_publishable_jDLdcyl5rKxSLWB0Z_9_eA_TEswQGJS';

const db = window.supabase
    ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY)
    : null;

// Yardımcı: Yerel saat dilimine göre bugünün tarihini (YYYY-MM-DD) döndür
function bugunTarihGetir() {
    const simdi = new Date();
    const y = simdi.getFullYear();
    const m = String(simdi.getMonth() + 1).padStart(2, '0');
    const d = String(simdi.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

// Yardımcı: Verilen tarihten 1 gün sonrasını (YYYY-MM-DD) döndür
function ertesiGunGetir(tarihStr) {
    const [yil, ay, gun] = tarihStr.split('-').map(Number);
    const tarih = new Date(yil, ay - 1, gun + 1);
    const y = tarih.getFullYear();
    const m = String(tarih.getMonth() + 1).padStart(2, '0');
    const d = String(tarih.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

// Yardımcı: En az 1 gece konaklama kuralını giriş/çıkış takvimlerine uygula
function enAzBirGeceAyarla(girisEl, cikisEl) {
    if (!girisEl || !cikisEl) return;
    const bugun = bugunTarihGetir();
    girisEl.min = bugun;
    cikisEl.min = girisEl.value ? ertesiGunGetir(girisEl.value) : ertesiGunGetir(bugun);

    girisEl.addEventListener('change', () => {
        if (!girisEl.value) return;
        const minCikis = ertesiGunGetir(girisEl.value);
        cikisEl.min = minCikis;
        if (cikisEl.value && cikisEl.value <= girisEl.value) {
            cikisEl.value = minCikis;
        }
    });
}

// Yardımcı: meta bilgisinden ("2 Kişilik", "4-5 Kişilik" vb.) maksimum kişi sayısını çıkar
function kapasiteCoz(metaMetni) {
    if (!metaMetni) return 10;
    const eslesme = metaMetni.match(/(\d+)(?:\s*-\s*(\d+))?\s*Kişilik/i);
    if (!eslesme) return 10;
    return eslesme[2] ? Number(eslesme[2]) : Number(eslesme[1]);
}

// Yardımcı: Ana sayfadaki misafir seçim kutusundan toplam kişi sayısını oku
function misafirSayisiCoz(selectEl) {
    if (!selectEl) return 0;
    const seciliMetin = selectEl.options[selectEl.selectedIndex]?.textContent || '';
    const sayilar = seciliMetin.match(/\d+/g);
    if (sayilar && sayilar.length > 0) {
        return sayilar.reduce((toplam, s) => toplam + Number(s), 0);
    }
    return parseInt(selectEl.value, 10) || 0;
}

// Yardımcı: Tarih aralığı çakışan dolu oda adlarını Supabase'den getir
async function doluOdalariGetir(giris, cikis) {
    if (!db || !giris || !cikis) return [];
    const { data, error } = await db
        .from('rezervasyonlar')
        .select('oda_adi')
        .lt('giris_tarihi', cikis)
        .gt('cikis_tarihi', giris);

    if (error || !data) {
        console.error('Müsaitlik sorgulanamadı:', error);
        return [];
    }
    return [...new Set(data.map(r => r.oda_adi))];
}

// Yardımcı: YYYY-MM-DD tarihini GG.AA.YYYY formatına çevir
function tarihFormatla(tarihStr) {
    if (!tarihStr) return '';
    const [yil, ay, gun] = tarihStr.split('-');
    return `${gun}.${ay}.${yil}`;
}

// 1. Mobil Menü Aç / Kapat
const menuBtn = document.getElementById('menuBtn');
if (menuBtn) {
    menuBtn.addEventListener('click', () => {
        document.getElementById('navLinks').classList.toggle('acik');
    });
}

// 2. Hızlı Rezervasyon Tarih, Kapasite ve Gerçek Müsaitlik Kontrolü (Ana Sayfa)
const form = document.getElementById('hizliRezervasyonForm');
if (form) {
    const girisInput = document.getElementById('girisTarihi');
    const cikisInput = document.getElementById('cikisTarihi');
    const misafirSelect = form.querySelector('select');
    enAzBirGeceAyarla(girisInput, cikisInput);

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const giris = girisInput.value;
        const cikis = cikisInput.value;
        const misafirSayisi = misafirSayisiCoz(misafirSelect);

        if (!giris || !cikis || cikis <= giris) {
            alert('Hata: En az 1 gece konaklama yapılmalıdır. Çıkış tarihi giriş tarihinden en az 1 gün sonra olmalıdır!');
            return;
        }

        const araBtn = form.querySelector('button[type="submit"]');
        if (araBtn) {
            araBtn.disabled = true;
            araBtn.textContent = 'Kontrol Ediliyor...';
        }

        const [{ data: tumOdalar }, doluOdalar] = await Promise.all([
            db ? db.from('odalar').select('ad, meta') : Promise.resolve({ data: [] }),
            doluOdalariGetir(giris, cikis)
        ]);

        if (araBtn) {
            araBtn.disabled = false;
            araBtn.textContent = 'Müsaitlik Ara';
        }

        const odalar = tumOdalar || [];
        if (odalar.length > 0) {
            const bosOdalar = odalar.filter(o => !doluOdalar.includes(o.ad));
            const uygunOdalar = bosOdalar.filter(o => misafirSayisi <= 0 || kapasiteCoz(o.meta) >= misafirSayisi);

            if (bosOdalar.length === 0) {
                alert(`${tarihFormatla(giris)} - ${tarihFormatla(cikis)} tarihleri arasında tüm odalarımız doludur. Lütfen farklı tarihler deneyiniz.`);
                return;
            }
            if (uygunOdalar.length === 0) {
                alert(`${tarihFormatla(giris)} - ${tarihFormatla(cikis)} tarihleri arasında ${misafirSayisi} misafir kapasitesine uygun müsait odamız bulunmamaktadır. Lütfen farklı tarih veya misafir sayısı deneyiniz.`);
                return;
            }
        }

        const misafirParam = misafirSayisi > 0 ? `&misafir=${encodeURIComponent(misafirSayisi)}` : '';
        window.location.href = `odalar.html?giris=${encodeURIComponent(giris)}&cikis=${encodeURIComponent(cikis)}${misafirParam}`;
    });
}

// 3 & 4. Odalar Sayfası: Veritabanından Odaları Çekme, Müsaitlik, Kapasite, Filtreleme ve Modal
const turFiltre = document.getElementById('turFiltre');
const fiyatSirala = document.getElementById('fiyatSirala');
const odalarListesi = document.getElementById('odalarListesi');
const odaModal = document.getElementById('odaModal');

if (odalarListesi && db) {
    const urlParams = new URLSearchParams(window.location.search);
    const seciliGiris = urlParams.get('giris');
    const seciliCikis = urlParams.get('cikis');
    const seciliMisafir = Number(urlParams.get('misafir')) || 0;
    const tarihFiltreliMi = Boolean(seciliGiris && seciliCikis && seciliCikis > seciliGiris);
    const aramaAktifMi = tarihFiltreliMi || seciliMisafir > 0;

    let tumOdalar = [];
    let doluOdalar = [];

    function odaDurumuGetir(oda) {
        const maxKisi = kapasiteCoz(oda.meta);
        const doluMu = tarihFiltreliMi && doluOdalar.includes(oda.ad);
        const kapasiteYetersizMi = !doluMu && seciliMisafir > 0 && maxKisi < seciliMisafir;
        return { maxKisi, doluMu, kapasiteYetersizMi };
    }

    function ekParamOlustur() {
        let param = '';
        if (tarihFiltreliMi) {
            param += `&giris=${encodeURIComponent(seciliGiris)}&cikis=${encodeURIComponent(seciliCikis)}`;
        }
        if (seciliMisafir > 0) {
            param += `&misafir=${encodeURIComponent(seciliMisafir)}`;
        }
        return param;
    }

    function musaitlikBannerGoster() {
        if (!aramaAktifMi) return;
        const eskiBanner = document.getElementById('musaitlikBanner');
        if (eskiBanner) eskiBanner.remove();

        const uygunSayisi = tumOdalar.filter(o => {
            const { doluMu, kapasiteYetersizMi } = odaDurumuGetir(o);
            return !doluMu && !kapasiteYetersizMi;
        }).length;

        const bilgiParcalari = [];
        if (tarihFiltreliMi) bilgiParcalari.push(`<strong>${tarihFormatla(seciliGiris)} – ${tarihFormatla(seciliCikis)}</strong>`);
        if (seciliMisafir > 0) bilgiParcalari.push(`<strong>${seciliMisafir} Misafir</strong>`);

        const banner = document.createElement('div');
        banner.id = 'musaitlikBanner';
        banner.className = 'musaitlik-banner';
        banner.innerHTML = `
            <div>
                ${bilgiParcalari.join(' · ')} için müsaitlik durumu:
                <span class="musaitlik-sayac">${uygunSayisi} / ${tumOdalar.length} Oda Uygun</span>
            </div>
            <a href="odalar.html" class="btn-outline banner-temizle">Arama Filtresini Temizle</a>
        `;
        odalarListesi.parentNode.insertBefore(banner, odalarListesi);
    }

    function odalariEkranaBas() {
        const secilenTur = turFiltre ? turFiltre.value : 'hepsi';
        const siralama = fiyatSirala ? fiyatSirala.value : 'varsayilan';

        let liste = tumOdalar.filter(oda => secilenTur === 'hepsi' || oda.tur === secilenTur);

        if (siralama === 'artan') liste.sort((a, b) => a.fiyat - b.fiyat);
        if (siralama === 'azalan') liste.sort((a, b) => b.fiyat - a.fiyat);

        if (liste.length === 0) {
            odalarListesi.innerHTML = '<p style="grid-column: 1 / -1; text-align: center; padding: 40px;">Bu kriterlere uygun oda bulunamadı.</p>';
            return;
        }

        const ekParam = ekParamOlustur();

        odalarListesi.innerHTML = liste.map(oda => {
            const { maxKisi, doluMu, kapasiteYetersizMi } = odaDurumuGetir(oda);
            const kapaliMi = doluMu || kapasiteYetersizMi;

            let rozetHtml = '';
            if (doluMu) {
                rozetHtml = '<span class="durum-rozet durum-dolu">Bu Tarihlerde Dolu</span>';
            } else if (kapasiteYetersizMi) {
                rozetHtml = `<span class="durum-rozet durum-kapasite">Maks. ${maxKisi} Kişilik</span>`;
            } else if (aramaAktifMi) {
                rozetHtml = '<span class="durum-rozet durum-musait">Müsait</span>';
            }

            let rezButonHtml = `<a href="rezervasyon.html?oda=${oda.fiyat}${ekParam}" class="btn-primary">Rezervasyon Yap</a>`;
            if (doluMu) {
                rezButonHtml = '<button class="btn-disabled" disabled>Dolu</button>';
            } else if (kapasiteYetersizMi) {
                rezButonHtml = '<button class="btn-disabled" disabled>Kapasite Yetersiz</button>';
            }

            return `
                <div class="card room-card ${kapaliMi ? 'oda-dolu' : ''}" data-id="${oda.id}">
                    <div class="card-img-wrap">
                        <img src="${oda.gorsel_url}" alt="${oda.ad}" loading="lazy">
                        ${rozetHtml}
                    </div>
                    <div class="card-body">
                        <h3>${oda.ad}</h3>
                        <div class="price">${Number(oda.fiyat).toLocaleString('tr-TR')} ₺ / Gece</div>
                        <p class="room-meta">${oda.meta}</p>
                        <p>${oda.aciklama || ''}</p>
                        <div class="card-buttons">
                            <button class="btn-outline detay-btn" data-id="${oda.id}">Detayları Gör</button>
                            ${rezButonHtml}
                        </div>
                    </div>
                </div>
            `;
        }).join('');
    }

    async function odalariYukle() {
        const [{ data, error }, doluListe] = await Promise.all([
            db.from('odalar').select('*').order('id', { ascending: true }),
            tarihFiltreliMi ? doluOdalariGetir(seciliGiris, seciliCikis) : Promise.resolve([])
        ]);

        if (error) {
            console.error('Odalar çekilemedi:', error);
            odalarListesi.innerHTML = '<p style="grid-column: 1 / -1; text-align: center; color: red;">Odalar yüklenirken hata oluştu.</p>';
            return;
        }

        tumOdalar = data;
        doluOdalar = doluListe;
        musaitlikBannerGoster();
        odalariEkranaBas();
    }

    odalariYukle();

    if (turFiltre) turFiltre.addEventListener('change', odalariEkranaBas);
    if (fiyatSirala) fiyatSirala.addEventListener('change', odalariEkranaBas);

    // Oda Detay Modalı
    if (odaModal) {
        odalarListesi.addEventListener('click', (e) => {
            const btn = e.target.closest('.detay-btn');
            if (!btn) return;

            const oda = tumOdalar.find(o => o.id == btn.dataset.id);
            if (!oda) return;

            document.getElementById('modalResim').src = oda.gorsel_url;
            document.getElementById('modalBaslik').textContent = oda.ad;
            document.getElementById('modalFiyat').textContent = `${Number(oda.fiyat).toLocaleString('tr-TR')} ₺ / Gece`;
            document.getElementById('modalMeta').textContent = oda.meta;

            const liste = document.getElementById('modalOzellikler');
            liste.innerHTML = oda.ozellikler
                .split(',')
                .map(ozellik => `<li>${ozellik.trim()}</li>`)
                .join('');

            const modalBtn = odaModal.querySelector('a.btn-primary, a.btn-disabled');
            const { maxKisi, doluMu, kapasiteYetersizMi } = odaDurumuGetir(oda);
            const ekParam = ekParamOlustur();

            if (modalBtn) {
                if (doluMu) {
                    modalBtn.className = 'btn-disabled';
                    modalBtn.textContent = 'Bu Tarihlerde Dolu';
                    modalBtn.removeAttribute('href');
                } else if (kapasiteYetersizMi) {
                    modalBtn.className = 'btn-disabled';
                    modalBtn.textContent = `Maks. ${maxKisi} Kişilik (Kapasite Yetersiz)`;
                    modalBtn.removeAttribute('href');
                } else {
                    modalBtn.className = 'btn-primary';
                    modalBtn.textContent = 'Bu Odayı Rezerve Et';
                    modalBtn.href = `rezervasyon.html?oda=${oda.fiyat}${ekParam}`;
                }
            }

            odaModal.classList.add('aktif');
        });

        document.getElementById('modalKapat').addEventListener('click', () => odaModal.classList.remove('aktif'));
        odaModal.addEventListener('click', (e) => {
            if (e.target === odaModal) odaModal.classList.remove('aktif');
        });
    }
}

// 5. Galeri Sayfası: Kategori Filtreleme ve Lightbox (İleri/Geri Geçiş)
const galeriGrid = document.getElementById('galeriGrid');
const lightbox = document.getElementById('lightbox');

if (galeriGrid && lightbox) {
    const filtreBtnler = document.querySelectorAll('.filtre-btn');
    const galeriOgeleri = Array.from(document.querySelectorAll('.galeri-item'));
    const lightboxResim = document.getElementById('lightboxResim');
    const lightboxBaslik = document.getElementById('lightboxBaslik');

    let gorunenOgeler = [...galeriOgeleri];
    let aktifIndex = 0;

    filtreBtnler.forEach(btn => {
        btn.addEventListener('click', () => {
            filtreBtnler.forEach(b => b.classList.remove('aktif'));
            btn.classList.add('aktif');

            const kategori = btn.dataset.kategori;
            galeriOgeleri.forEach(oge => {
                const uygunMu = (kategori === 'hepsi' || oge.dataset.kategori === kategori);
                oge.style.display = uygunMu ? 'block' : 'none';
            });

            gorunenOgeler = galeriOgeleri.filter(oge => oge.style.display !== 'none');
        });
    });

    function resmiGoster(index) {
        aktifIndex = (index + gorunenOgeler.length) % gorunenOgeler.length;
        const img = gorunenOgeler[aktifIndex].querySelector('img');
        lightboxResim.src = img.src;
        lightboxBaslik.textContent = img.alt;
        lightbox.classList.add('aktif');
    }

    galeriOgeleri.forEach(oge => {
        oge.addEventListener('click', () => {
            resmiGoster(gorunenOgeler.indexOf(oge));
        });
    });

    document.getElementById('sonrakiBtn').addEventListener('click', () => resmiGoster(aktifIndex + 1));
    document.getElementById('oncekiBtn').addEventListener('click', () => resmiGoster(aktifIndex - 1));
    document.getElementById('lightboxKapat').addEventListener('click', () => lightbox.classList.remove('aktif'));

    lightbox.addEventListener('click', (e) => {
        if (e.target === lightbox) lightbox.classList.remove('aktif');
    });

    document.addEventListener('keydown', (e) => {
        if (!lightbox.classList.contains('aktif')) return;
        if (e.key === 'ArrowRight') resmiGoster(aktifIndex + 1);
        if (e.key === 'ArrowLeft') resmiGoster(aktifIndex - 1);
        if (e.key === 'Escape') lightbox.classList.remove('aktif');
    });
}

// 6. Rezervasyon Sayfası: Dinamik Oda Listesi, Kapasite, Müsaitlik, Kopyala ve Supabase Kayıt
const rezForm = document.getElementById('rezervasyonForm');

if (rezForm) {
    const girisEl = document.getElementById('rezGiris');
    const cikisEl = document.getElementById('rezCikis');
    const odaEl = document.getElementById('odaSecim');
    const yetiskinEl = document.getElementById('yetiskin');
    const cocukEl = document.getElementById('cocuk');
    const kosulOnayEl = document.getElementById('kosulOnay');
    const hataKutusu = document.getElementById('formHata');
    const rezModal = document.getElementById('rezModal');
    const gonderBtn = rezForm.querySelector('button[type="submit"]');

    // En az 1 gece konaklama kuralı
    enAzBirGeceAyarla(girisEl, cikisEl);

    // Anlık müsaitlik mesaj kutusunu formun içine dinamik ekle
    const musaitBilgi = document.createElement('div');
    musaitBilgi.id = 'musaitlikDurum';
    musaitBilgi.className = 'musaitlik-bilgi';
    musaitBilgi.style.display = 'none';
    hataKutusu.parentNode.insertBefore(musaitBilgi, hataKutusu);

    // Onay penceresindeki rezervasyon kodunun yanına "Kopyala" butonu ekle
    const onayKodEl = document.getElementById('onayKod');
    if (onayKodEl && !document.getElementById('koduKopyalaBtn')) {
        const kopyalaBtn = document.createElement('button');
        kopyalaBtn.type = 'button';
        kopyalaBtn.id = 'koduKopyalaBtn';
        kopyalaBtn.className = 'btn-kopyala';
        kopyalaBtn.textContent = 'Kopyala';
        onayKodEl.insertAdjacentElement('afterend', kopyalaBtn);

        kopyalaBtn.addEventListener('click', async () => {
            const kodMetni = onayKodEl.textContent.trim();
            if (!kodMetni) return;

            try {
                await navigator.clipboard.writeText(kodMetni);
            } catch {
                const gecici = document.createElement('textarea');
                gecici.value = kodMetni;
                document.body.appendChild(gecici);
                gecici.select();
                document.execCommand('copy');
                gecici.remove();
            }

            kopyalaBtn.textContent = 'Kopyalandı ✓';
            kopyalaBtn.classList.add('kopyalandi');
            setTimeout(() => {
                kopyalaBtn.textContent = 'Kopyala';
                kopyalaBtn.classList.remove('kopyalandi');
            }, 2000);
        });
    }

    let secilenOdaDoluMu = false;

    function ozetiHesapla() {
        if (!odaEl.options.length) return null;
        const seciliOpt = odaEl.options[odaEl.selectedIndex];
        const gecelikFiyat = Number(odaEl.value);
        const odaAdi = seciliOpt.text.split('—')[0].trim();
        const maxKapasite = Number(seciliOpt.dataset.kapasite || 10);
        const toplamMisafir = Number(yetiskinEl.value) + Number(cocukEl.value);
        const misafirMetni = cocukEl.value > 0
            ? `${yetiskinEl.value} Yetişkin, ${cocukEl.value} Çocuk`
            : `${yetiskinEl.value} Yetişkin`;

        document.getElementById('ozetOda').textContent = odaAdi;
        document.getElementById('ozetMisafir').textContent = `${misafirMetni} (Maks. ${maxKapasite} Kişi)`;
        document.getElementById('ozetGecelik').textContent = gecelikFiyat.toLocaleString('tr-TR') + ' ₺';

        if (girisEl.value && cikisEl.value) {
            const farkMs = new Date(cikisEl.value) - new Date(girisEl.value);
            const geceSayisi = Math.round(farkMs / (1000 * 60 * 60 * 24));

            if (geceSayisi >= 1) {
                const toplam = geceSayisi * gecelikFiyat;
                document.getElementById('ozetGece').textContent = `${geceSayisi} Gece`;
                document.getElementById('ozetToplam').textContent = toplam.toLocaleString('tr-TR') + ' ₺';
                return { geceSayisi, toplam, odaAdi, misafirMetni, maxKapasite, toplamMisafir };
            } else {
                document.getElementById('ozetGece').textContent = 'En az 1 gece seçiniz';
                document.getElementById('ozetToplam').textContent = '0 ₺';
            }
        } else {
            document.getElementById('ozetGece').textContent = 'Tarih seçiniz';
            document.getElementById('ozetToplam').textContent = '0 ₺';
        }
        return { geceSayisi: 0, toplam: 0, odaAdi, misafirMetni, maxKapasite, toplamMisafir };
    }

    async function anlikMusaitlikKontrolEt() {
        const hesap = ozetiHesapla();
        musaitBilgi.style.display = 'none';
        hataKutusu.style.display = 'none';
        secilenOdaDoluMu = false;
        gonderBtn.disabled = false;
        gonderBtn.textContent = 'Rezervasyonu Tamamla';

        if (!hesap) return;

        if (hesap.toplamMisafir > hesap.maxKapasite) {
            hataKutusu.textContent = `"${hesap.odaAdi}" en fazla ${hesap.maxKapasite} kişiliktir. ${hesap.toplamMisafir} misafir için daha geniş bir oda (ör. Aile Odası veya King Süit) seçiniz.`;
            hataKutusu.style.display = 'block';
            gonderBtn.disabled = true;
            gonderBtn.textContent = `Oda Kapasitesi Aşıldı (Maks. ${hesap.maxKapasite} Kişi)`;
            return;
        }

        if (hesap.geceSayisi < 1 || !db) return;

        const doluOdalar = await doluOdalariGetir(girisEl.value, cikisEl.value);

        if (doluOdalar.includes(hesap.odaAdi)) {
            secilenOdaDoluMu = true;
            hataKutusu.textContent = `"${hesap.odaAdi}" seçtiğiniz ${tarihFormatla(girisEl.value)} – ${tarihFormatla(cikisEl.value)} tarihleri arasında doludur. Lütfen farklı bir oda veya tarih seçiniz.`;
            hataKutusu.style.display = 'block';
            gonderBtn.disabled = true;
            gonderBtn.textContent = 'Seçilen Tarihlerde Dolu';
        } else {
            musaitBilgi.textContent = `"${hesap.odaAdi}" seçtiğiniz tarihlerde ve misafir sayısında müsaittir.`;
            musaitBilgi.style.display = 'block';
        }
    }

    window.addEventListener('rezervasyonGuncellendi', anlikMusaitlikKontrolEt);

    async function rezOdalariYukle() {
        if (!db) return;
        const { data, error } = await db
            .from('odalar')
            .select('ad, fiyat, meta')
            .order('id', { ascending: true });

        if (!error && data && data.length > 0) {
            odaEl.innerHTML = data.map(oda => {
                const maxKisi = kapasiteCoz(oda.meta);
                return `<option value="${oda.fiyat}" data-kapasite="${maxKisi}">${oda.ad} — ${Number(oda.fiyat).toLocaleString('tr-TR')} ₺ / Gece (Maks. ${maxKisi} Kişi)</option>`;
            }).join('');
        }

        const params = new URLSearchParams(window.location.search);
        const secilenOda = params.get('oda');
        const paramGiris = params.get('giris');
        const paramCikis = params.get('cikis');
        const paramMisafir = Number(params.get('misafir')) || 0;

        if (secilenOda) odaEl.value = secilenOda;
        if (paramGiris) {
            girisEl.value = paramGiris;
            cikisEl.min = ertesiGunGetir(paramGiris);
        }
        if (paramCikis) cikisEl.value = paramCikis;

        if (paramMisafir > 0) {
            const yetiskinDegerler = Array.from(yetiskinEl.options).map(o => Number(o.value));
            const maxYetiskin = Math.max(...yetiskinDegerler);

            if (yetiskinDegerler.includes(paramMisafir)) {
                yetiskinEl.value = String(paramMisafir);
                cocukEl.value = '0';
            } else if (paramMisafir > maxYetiskin) {
                yetiskinEl.value = String(maxYetiskin);
                const kalan = paramMisafir - maxYetiskin;
                const cocukDegerler = Array.from(cocukEl.options).map(o => Number(o.value));
                if (cocukDegerler.includes(kalan)) {
                    cocukEl.value = String(kalan);
                }
            }
        }

        await anlikMusaitlikKontrolEt();
    }

    rezOdalariYukle();

    [girisEl, cikisEl, odaEl, yetiskinEl, cocukEl].forEach(el => {
        el.addEventListener('change', anlikMusaitlikKontrolEt);
    });

    rezForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        hataKutusu.style.display = 'none';

        const adSoyad = document.getElementById('adSoyad').value.trim();
        const eposta = document.getElementById('eposta').value.trim();
        const telefon = document.getElementById('telefon').value.trim();
        const hesap = ozetiHesapla();

        if (!girisEl.value || !cikisEl.value) {
            hataKutusu.textContent = 'Lütfen giriş ve çıkış tarihlerini seçiniz.';
            hataKutusu.style.display = 'block';
            return;
        }
        if (!hesap || hesap.geceSayisi < 1) {
            hataKutusu.textContent = 'Aynı gün giriş-çıkış yapılamaz. En az 1 gece konaklama seçmelisiniz.';
            hataKutusu.style.display = 'block';
            return;
        }
        if (hesap.toplamMisafir > hesap.maxKapasite) {
            hataKutusu.textContent = `"${hesap.odaAdi}" en fazla ${hesap.maxKapasite} kişiliktir. Lütfen kişi sayısını düşürün veya daha geniş bir oda seçin.`;
            hataKutusu.style.display = 'block';
            return;
        }
        if (adSoyad.length < 3 || !eposta.includes('@') || telefon.length < 10) {
            hataKutusu.textContent = 'Lütfen ad soyad, geçerli bir e-posta ve telefon numarası giriniz.';
            hataKutusu.style.display = 'block';
            return;
        }
        if (kosulOnayEl && !kosulOnayEl.checked) {
            hataKutusu.textContent = 'Devam etmek için iptal ve konaklama koşullarını onaylamalısınız.';
            hataKutusu.style.display = 'block';
            return;
        }
        if (!db) {
            hataKutusu.textContent = 'Veritabanı bağlantısı kurulamadı. Sayfayı yenileyip tekrar deneyiniz.';
            hataKutusu.style.display = 'block';
            return;
        }

        gonderBtn.disabled = true;
        gonderBtn.textContent = 'Müsaitlik Kontrol Ediliyor...';

        const doluOdalar = await doluOdalariGetir(girisEl.value, cikisEl.value);
        if (secilenOdaDoluMu || doluOdalar.includes(hesap.odaAdi)) {
            hataKutusu.textContent = `Üzgünüz, "${hesap.odaAdi}" seçtiğiniz tarihlerde dolu. Lütfen başka bir oda veya tarih seçiniz.`;
            hataKutusu.style.display = 'block';
            gonderBtn.disabled = true;
            gonderBtn.textContent = 'Seçilen Tarihlerde Dolu';
            return;
        }

        gonderBtn.textContent = 'Rezervasyon Kaydediliyor...';
        const rezKod = 'VL-' + Math.floor(10000 + Math.random() * 90000);

        const { error } = await db.from('rezervasyonlar').insert([{
            rezervasyon_kodu: rezKod,
            ad_soyad: adSoyad,
            eposta: eposta,
            telefon: telefon,
            oda_adi: hesap.odaAdi,
            giris_tarihi: girisEl.value,
            cikis_tarihi: cikisEl.value,
            gece_sayisi: hesap.geceSayisi,
            misafir_bilgisi: hesap.misafirMetni,
            toplam_tutar: hesap.toplam
        }]);

        gonderBtn.disabled = false;
        gonderBtn.textContent = 'Rezervasyonu Tamamla';

        if (error) {
            console.error('Supabase hatası:', error);
            hataKutusu.textContent = 'Kayıt hatası: ' + error.message;
            hataKutusu.style.display = 'block';
            return;
        }

        const tarihMetni = `${girisEl.value} / ${cikisEl.value} (${hesap.geceSayisi} Gece)`;
        document.getElementById('onayKod').textContent = rezKod;
        document.getElementById('onayEposta').textContent = eposta;
        document.getElementById('onayMisafir').textContent = adSoyad;
        document.getElementById('onayOda').textContent = hesap.odaAdi;
        document.getElementById('onayTarih').textContent = tarihMetni;
        document.getElementById('onayTutar').textContent = hesap.toplam.toLocaleString('tr-TR') + ' ₺';

        rezModal.classList.add('aktif');
        rezForm.reset();
        cikisEl.min = ertesiGunGetir(bugunTarihGetir());
        musaitBilgi.style.display = 'none';
        ozetiHesapla();
    });

    document.getElementById('rezModalKapat').addEventListener('click', () => rezModal.classList.remove('aktif'));
    rezModal.addEventListener('click', (e) => {
        if (e.target === rezModal) rezModal.classList.remove('aktif');
    });
}

// 7. Hakkımızda & İletişim Sayfası: İletişim Formu + Supabase Kayıt
const iletisimForm = document.getElementById('iletisimForm');

if (iletisimForm) {
    const hataEl = document.getElementById('iletisimHata');
    const basariEl = document.getElementById('iletisimBasari');
    const mesajBtn = iletisimForm.querySelector('button[type="submit"]');

    iletisimForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        hataEl.style.display = 'none';
        basariEl.style.display = 'none';

        const ad = document.getElementById('iletisimAd').value.trim();
        const eposta = document.getElementById('iletisimEposta').value.trim();
        const konuEl = document.getElementById('iletisimKonu');
        const konu = konuEl ? konuEl.value : 'Genel';
        const mesaj = document.getElementById('iletisimMesaj').value.trim();

        if (ad.length < 3) {
            hataEl.textContent = 'Lütfen adınızı ve soyadınızı giriniz.';
            hataEl.style.display = 'block';
            return;
        }
        if (!eposta.includes('@')) {
            hataEl.textContent = 'Lütfen geçerli bir e-posta adresi giriniz.';
            hataEl.style.display = 'block';
            return;
        }
        if (mesaj.length < 10) {
            hataEl.textContent = 'Mesajınız en az 10 karakter olmalıdır.';
            hataEl.style.display = 'block';
            return;
        }
        if (!db) {
            hataEl.textContent = 'Veritabanı bağlantısı kurulamadı. Sayfayı yenileyip tekrar deneyiniz.';
            hataEl.style.display = 'block';
            return;
        }

        mesajBtn.disabled = true;
        mesajBtn.textContent = 'Gönderiliyor...';

        const { error } = await db.from('iletisim_mesajlari').insert([{
            ad_soyad: ad,
            eposta: eposta,
            konu: konu,
            mesaj: mesaj
        }]);

        mesajBtn.disabled = false;
        mesajBtn.textContent = 'Mesajı Gönder';

        if (error) {
            console.error('Supabase hatası:', error);
            hataEl.textContent = 'Gönderim hatası: ' + error.message;
            hataEl.style.display = 'block';
            return;
        }

        basariEl.innerHTML = `<strong>Mesajınız İletildi!</strong><br>
            Teşekkürler ${ad}, en kısa sürede <strong>${eposta}</strong> adresinden size dönüş yapacağız.`;
        basariEl.style.display = 'block';
        iletisimForm.reset();
    });
}

// 8. Rezervasyon Sorgulama ve İptal Etme (Supabase SELECT + DELETE)
const sorguForm = document.getElementById('sorguForm');

if (sorguForm) {
    const sorguInput = document.getElementById('sorguKod');
    const sorguHata = document.getElementById('sorguHata');
    const sorguSonuc = document.getElementById('sorguSonuc');
    const sorguBtn = sorguForm.querySelector('button[type="submit"]');

    sorguForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        sorguHata.style.display = 'none';
        sorguSonuc.style.display = 'none';

        const kod = sorguInput.value.trim().toUpperCase();
        if (!kod) return;

        if (!db) {
            sorguHata.textContent = 'Veritabanı bağlantısı kurulamadı.';
            sorguHata.style.display = 'block';
            return;
        }

        sorguBtn.disabled = true;
        sorguBtn.textContent = 'Aranıyor...';

        const { data, error } = await db
            .from('rezervasyonlar')
            .select('*')
            .eq('rezervasyon_kodu', kod)
            .maybeSingle();

        sorguBtn.disabled = false;
        sorguBtn.textContent = 'Sorgula';

        if (error) {
            console.error('Sorgu hatası:', error);
            sorguHata.textContent = 'Sorgulama sırasında bir hata oluştu.';
            sorguHata.style.display = 'block';
            return;
        }

        if (!data) {
            sorguHata.textContent = `"${kod}" koduna ait bir rezervasyon bulunamadı.`;
            sorguHata.style.display = 'block';
            return;
        }

        sorguSonuc.innerHTML = `
            <div class="sorgu-sonuc-baslik">
                <strong>${data.rezervasyon_kodu}</strong>
                <span class="sorgu-durum">Onaylandı</span>
            </div>
            <div class="sorgu-satir"><span>Misafir:</span><span>${data.ad_soyad}</span></div>
            <div class="sorgu-satir"><span>Oda:</span><span>${data.oda_adi}</span></div>
            <div class="sorgu-satir"><span>Tarihler:</span><span>${data.giris_tarihi} / ${data.cikis_tarihi} (${data.gece_sayisi} Gece)</span></div>
            <div class="sorgu-satir"><span>Misafir Sayısı:</span><span>${data.misafir_bilgisi}</span></div>
            <div class="sorgu-satir toplam"><span>Toplam Tutar:</span><span>${Number(data.toplam_tutar).toLocaleString('tr-TR')} ₺</span></div>
            <div class="sorgu-aksiyon">
                <button type="button" class="btn-iptal" id="rezIptalBtn">Rezervasyonu İptal Et</button>
            </div>
        `;
        sorguSonuc.style.display = 'block';

        const iptalBtn = document.getElementById('rezIptalBtn');
        iptalBtn.addEventListener('click', async () => {
            const onay = confirm(`${data.rezervasyon_kodu} kodlu (${data.oda_adi}, ${data.giris_tarihi} / ${data.cikis_tarihi}) rezervasyonunuzu iptal etmek istediğinize emin misiniz?`);
            if (!onay) return;

            iptalBtn.disabled = true;
            iptalBtn.textContent = 'İptal Ediliyor...';

            const { data: silinen, error: silmeHata } = await db
                .from('rezervasyonlar')
                .delete()
                .eq('rezervasyon_kodu', data.rezervasyon_kodu)
                .select();

            if (silmeHata) {
                console.error('İptal hatası:', silmeHata);
                sorguHata.textContent = 'İptal işlemi sırasında hata oluştu: ' + silmeHata.message;
                sorguHata.style.display = 'block';
                iptalBtn.disabled = false;
                iptalBtn.textContent = 'Rezervasyonu İptal Et';
                return;
            }

            if (!silinen || silinen.length === 0) {
                sorguHata.textContent = 'Rezervasyon silinemedi. Supabase DELETE yetkisini kontrol ediniz.';
                sorguHata.style.display = 'block';
                iptalBtn.disabled = false;
                iptalBtn.textContent = 'Rezervasyonu İptal Et';
                return;
            }

            sorguSonuc.innerHTML = `
                <div class="sorgu-iptal-mesaj">
                    <strong>${data.rezervasyon_kodu}</strong> kodlu rezervasyonunuz iptal edildi.
                    <strong>${data.oda_adi}</strong> seçili tarihler için tekrar müsait duruma getirildi.
                </div>
            `;
            sorguInput.value = '';
            window.dispatchEvent(new Event('rezervasyonGuncellendi'));
        });
    });
}

// 9. Ana Sayfa: Öne Çıkan Odaları Supabase'den Çekme
const oneCikanOdalar = document.getElementById('oneCikanOdalar');

if (oneCikanOdalar && db) {
    async function oneCikanlariYukle() {
        const { data, error } = await db
            .from('odalar')
            .select('*')
            .eq('one_cikan', true)
            .order('id', { ascending: true })
            .limit(3);

        if (error || !data || data.length === 0) {
            oneCikanOdalar.innerHTML = '<p style="grid-column: 1 / -1; text-align: center;">Öne çıkan odalar yüklenemedi.</p>';
            return;
        }

        oneCikanOdalar.innerHTML = data.map(oda => `
            <div class="card room-card">
                <img src="${oda.gorsel_url}" alt="${oda.ad}" loading="lazy">
                <div class="card-body">
                    <h3>${oda.ad}</h3>
                    <div class="price">${Number(oda.fiyat).toLocaleString('tr-TR')} ₺ / Gece</div>
                    <p>${oda.aciklama || ''}</p>
                    <a href="odalar.html" class="btn-primary">Detayları Gör</a>
                </div>
            </div>
        `).join('');
    }

    oneCikanlariYukle();
}