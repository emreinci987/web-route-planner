export type FaqItem = { q: string; a: string }
export type FaqGroup = { id: 'urun' | 'teknik'; label: string; items: FaqItem[] }

export const FAQ_GROUPS: FaqGroup[] = [
  {
    id: 'urun',
    label: 'Ürün',
    items: [
      {
        q: 'Tahmin ne kadar güvenilir?',
        a: 'Model, aynı güzergâhın geçmiş örüntüsü + canlı trafik sinyaliyle çalışır; ortalama ±3 dk hata payıyla 2 saat ilerisini tahmin eder. Her tahminde güven yüzdesini gösteririz.',
      },
      {
        q: 'Neden beklememi öneriyor? Reklam mı?',
        a: 'Hayır. Öneri tamamen süre eğrisinin matematiği: eğri ileride düşüyorsa beklemek kazandırır; düzse "şimdi çık" deriz.',
      },
      {
        q: 'Toplu taşıma destekleniyor mu?',
        a: 'Rota hesabı evet; çıkış-zamanı tahmini şu an sadece araç modlarında aktif.',
      },
      {
        q: 'Konum verim saklanıyor mu?',
        a: 'Aramalar cihazında (localStorage) tutulur; sunucuda kişisel geçmiş saklamayız. Detaylar gizlilik sayfasında.',
      },
      {
        q: 'Ücretli mi?',
        a: 'Kişisel kullanım ücretsiz; Google’ın aylık ücretsiz kotası çoğu kullanıcı için yeterli.',
      },
    ],
  },
  {
    id: 'teknik',
    label: 'Teknik',
    items: [
      {
        q: 'Hangisini seçmeliyim: Routes API mi Directions API mi?',
        a: 'Routes API (yeni nesil): trafik-dahil süreler ve alan bazlı fiyatlandırmayla daha verimli.',
      },
      {
        q: 'WebGL desteklenmeyen tarayıcıda ne olur?',
        a: 'Harita otomatik raster moda düşer; tüm rota ve tahmin özellikleri çalışmaya devam eder.',
      },
      {
        q: 'Kota aşımı nasıl önlenir?',
        a: 'Autocomplete’te session token, istek debounce’u ve sonuç önbelleği kullanıyoruz; Cloud Console’dan kota alarmı kurmanı öneririz.',
      },
      {
        q: 'Model nerede çalışıyor?',
        a: 'Tahmin çıkarımı hafif bir serviste; eğri JSON olarak gelir, chart tarayıcıda SVG ile çizilir.',
      },
      {
        q: 'Kendi şehrimde çalışır mı?',
        a: 'Google’ın trafik verisi olan her şehirde; tahmin kalitesi veri yoğunluğuyla artar.',
      },
    ],
  },
]

const norm = (s: string) => s.toLocaleLowerCase('tr')

/** Sorguyla eşleşen soruları gruplarıyla birlikte döndürür (soru + cevap metninde arar) */
export function filterFaq(query: string): { group: FaqGroup; item: FaqItem }[] {
  const q = norm(query.trim())
  if (!q) return []
  const out: { group: FaqGroup; item: FaqItem }[] = []
  for (const group of FAQ_GROUPS) {
    for (const item of group.items) {
      if (norm(item.q).includes(q) || norm(item.a).includes(q)) out.push({ group, item })
    }
  }
  return out
}
