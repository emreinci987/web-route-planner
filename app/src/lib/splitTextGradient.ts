import type { SplitText } from 'gsap/SplitText'

/**
 * SplitText her kelimeyi inline-block div'e sarar; bu div'ler üstteki
 * .text-gradient span'ının `background-clip: text` mirasını keser ve gradyan
 * kelimeler görünmez olur (renk transparent kalır, arka plan kırpılır).
 * Çözüm: gradyan span'ı içindeki kelime div'lerine sınıfı bizzat uygula.
 */
export function fixGradientSplitWords(split: SplitText): void {
  for (const word of split.words ?? []) {
    if ((word as HTMLElement).parentElement?.classList.contains('text-gradient')) {
      ;(word as HTMLElement).classList.add('text-gradient')
    }
  }
}
