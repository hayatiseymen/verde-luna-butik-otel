# Verde & Luna Butik Otel

HTML, CSS, JavaScript ve Supabase kullanılarak geliştirilmiş, gerçek zamanlı müsaitlik ve rezervasyon yönetimine sahip dinamik butik otel web uygulaması.

**Canlı Demo:** https://hayatiseymen.github.io/verde-luna-butik-otel/

## Özellikler

- **Dinamik Oda Yönetimi:** Öne çıkan odalar ve tüm oda listesi Supabase veritabanından anlık olarak çekilir; oda türüne göre filtreleme, fiyata göre sıralama ve detay penceresi (modal) desteklenir.
- **Gerçek Zamanlı Müsaitlik & Kapasite Kontrolü:** Ana sayfadaki tarih ve misafir sayısına göre çakışan rezervasyonlar ile oda kapasiteleri kontrol edilir; dolu veya kapasitesi yetersiz odalar otomatik olarak işaretlenip kilitlenir.
- **Rezervasyon Oluşturma:** En az 1 gece konaklama şartı, anlık fiyat/gece hesaplama, kişi kapasitesi doğrulaması, çift rezervasyon koruması ve iptal koşulları onayı bulunur.
- **Sorgulama & İptal Sistemi:** Oluşturulan benzersiz `VL-XXXXX` kodu tek tıkla kopyalanabilir; rezervasyon koduyla detaylar sorgulanabilir ve iptal edildiğinde oda seçili tarihler için anında tekrar müsait hale gelir.
- **Fotoğraf Galerisi & İletişim:** Kategori filtreli lightbox galerisi, otel kuralları/konum haritası ve veritabanına kayıtlı iletişim formu yer alır.

## Kullanılan Teknolojiler

- **Ön Yüz:** HTML5, CSS3 (Responsive Grid/Flexbox), Vanilla JavaScript
- **Veritabanı & Arka Uç:** Supabase (PostgreSQL, Row Level Security)

## Veritabanı Tabloları (Supabase)

- `odalar` — Oda bilgileri, gecelik fiyatlar, kapasite/meta verileri ve görseller
- `rezervasyonlar` — Rezervasyon kodları, tarih aralıkları, misafir bilgileri ve toplam tutarlar
- `iletisim_mesajlari` — İletişim formundan gönderilen kullanıcı mesajları

## Sayfa Yapısı

- `index.html` — Ana sayfa, hızlı müsaitlik arama ve öne çıkan odalar
- `odalar.html` — Oda listesi, müsaitlik rozetleri, filtreleme ve detay modalı
- `rezervasyon.html` — Rezervasyon formu, canlı özet, kod sorgulama ve iptal ekranı
- `galeri.html` — Kategori filtreli fotoğraf galerisi ve lightbox
- `hakkimizda.html` — Otel hikayesi, konaklama kuralları, harita ve iletişim formu