//! Image du statut Discord : splash du skin recadré + KDA incrusté.
//! Dessinée ici, puis hébergée par le Worker Cloudflare (`discord-worker/`) pour que Discord puisse la télécharger.

use ab_glyph::{point, Font, FontVec, PxScale, ScaleFont};
use image::{imageops, RgbImage};
use std::sync::OnceLock;

const SIZE: u32 = 300;
const NAVY: [f32; 3] = [1.0, 10.0, 19.0];
const GOLD: [u8; 3] = [200, 170, 110];
const CREAM: [u8; 3] = [240, 230, 210];
const RED: [u8; 3] = [255, 92, 92];

/// Police Windows (Segoe UI Black, sinon Bold) : rien à embarquer dans l'exe.
fn font() -> Option<&'static FontVec> {
    static F: OnceLock<Option<FontVec>> = OnceLock::new();
    F.get_or_init(|| {
        ["seguibl.ttf", "segoeuib.ttf"]
            .iter()
            .find_map(|n| std::fs::read(format!(r"C:\Windows\Fonts\{n}")).ok().and_then(|b| FontVec::try_from_vec(b).ok()))
    })
    .as_ref()
}

/// Splash (JPEG 16:9) → carré centré de SIZE px.
pub fn background(jpeg: &[u8]) -> Option<RgbImage> {
    let img = image::load_from_memory(jpeg).ok()?.to_rgb8();
    let side = img.width().min(img.height());
    let sq = imageops::crop_imm(&img, (img.width() - side) / 2, (img.height() - side) / 2, side, side).to_image();
    Some(imageops::resize(&sq, SIZE, SIZE, imageops::FilterType::Triangle))
}

fn blend(img: &mut RgbImage, x: i32, y: i32, col: [f32; 3], a: f32) {
    if x < 0 || y < 0 || x >= SIZE as i32 || y >= SIZE as i32 || a <= 0.0 {
        return;
    }
    let p = img.get_pixel_mut(x as u32, y as u32);
    for i in 0..3 {
        p[i] = (p[i] as f32 * (1.0 - a) + col[i] * a).round() as u8;
    }
}

/// Une ligne de texte centrée, en plusieurs couleurs, avec une ombre portée.
fn draw_line(img: &mut RgbImage, f: &FontVec, size: f32, baseline: f32, segs: &[(String, [u8; 3])]) {
    let scale = PxScale::from(size);
    let sf = f.as_scaled(scale);
    let width: f32 = segs.iter().flat_map(|(s, _)| s.chars()).map(|c| sf.h_advance(f.glyph_id(c))).sum();
    for shadow in [true, false] {
        let off = if shadow { 2.0 } else { 0.0 };
        let mut x = (SIZE as f32 - width) / 2.0;
        for (text, col) in segs {
            let col = if shadow { [0.0; 3] } else { col.map(f32::from) };
            for c in text.chars() {
                let id = f.glyph_id(c);
                if let Some(o) = f.outline_glyph(id.with_scale_and_position(scale, point(x + off, baseline + off))) {
                    let b = o.px_bounds();
                    o.draw(|gx, gy, cov| {
                        let a = if shadow { cov * 0.75 } else { cov };
                        blend(img, b.min.x as i32 + gx as i32, b.min.y as i32 + gy as i32, col, a);
                    });
                }
                x += sf.h_advance(id);
            }
        }
    }
}

/// Image finale (JPEG) : dégradé sombre en bas, KDA (morts en rouge), CS et participation aux kills, liseré doré.
/// Chaque chiffre est facultatif : seuls ceux fournis sont dessinés.
pub fn render(bg: &RgbImage, kda: Option<(i64, i64, i64)>, cs: Option<i64>, kp: Option<i64>) -> Option<Vec<u8>> {
    let f = font()?;
    let mut img = bg.clone();
    let stats = [cs.map(|c| format!("{c} CS")), kp.map(|p| format!("{p} % KP"))].into_iter().flatten().collect::<Vec<_>>().join(" · ");
    let top = if kda.is_some() { 0.38 } else { 0.6 };
    for y in 0..SIZE as i32 {
        let t = ((y as f32 / SIZE as f32 - top) / (1.0 - top)).clamp(0.0, 1.0);
        for x in 0..SIZE as i32 {
            blend(&mut img, x, y, NAVY, t * 0.92);
        }
    }
    if let Some((k, d, a)) = kda {
        let segs = [(format!("{k}/"), CREAM), (d.to_string(), RED), (format!("/{a}"), CREAM)];
        draw_line(&mut img, f, 66.0, SIZE as f32 - if stats.is_empty() { 28.0 } else { 58.0 }, &segs);
    }
    if !stats.is_empty() {
        let (size, up) = if kda.is_some() { (26.0, 20.0) } else { (34.0, 26.0) };
        draw_line(&mut img, f, size, SIZE as f32 - up, &[(stats, GOLD)]);
    }
    let gold = GOLD.map(f32::from);
    for i in 0..SIZE as i32 {
        for w in 0..4 {
            let e = SIZE as i32 - 1 - w;
            for (x, y) in [(i, w), (i, e), (w, i), (e, i)] {
                blend(&mut img, x, y, gold, 0.85);
            }
        }
    }
    let mut out = Vec::new();
    image::codecs::jpeg::JpegEncoder::new_with_quality(&mut out, 90).encode_image(&img).ok()?;
    Some(out)
}

#[cfg(test)]
mod tests {
    /// Rendu de contrôle : `HEXTECH_CARD_SPLASH=<splash.jpg> cargo test card_preview -- --ignored`
    #[test]
    #[ignore]
    fn card_preview() {
        let src = std::fs::read(std::env::var("HEXTECH_CARD_SPLASH").unwrap()).unwrap();
        let bg = super::background(&src).unwrap();
        let cases = [("", Some((5, 1, 3)), Some(142), Some(62)), ("-kda", Some((5, 1, 3)), None, None), ("-stats", None, Some(142), Some(62))];
        for (tag, kda, cs, kp) in cases {
            let jpg = super::render(&bg, kda, cs, kp).unwrap();
            std::fs::write(std::env::temp_dir().join(format!("hextech-card-preview{tag}.jpg")), jpg).unwrap();
        }
    }
}
