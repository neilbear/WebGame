# 《廟口保衛戰》Nano Banana 生圖清單

共 9 張。**先生第 1 張主視覺**，它會定下整體畫風；之後每一張都把第 1 張當參考圖一起附上，全部的圖才會是同一種風格。

生成後原圖直接存進 `temple-defense/art-src/`，用下表的檔名。去背、裁切、縮放和接進遊戲都由 Claude 處理。提示詞用英文，Nano Banana 會比較聽話。

| 順序 | 存檔名稱 | 附上的參考圖 | 比例 |
|---|---|---|---|
| 1 | `01_key_art.png` | 不用 | 16:9 |
| 2 | `02_towers.png` | 01 | 16:9 |
| 3 | `03_enemies.png` | 01 | 16:9 |
| 4 | `04_nian.png` | 01 | 1:1 |
| 5 | `05_cards_guardians.png` | 01 | 16:9 |
| 6 | `06_cards_spells.png` | 01、05 | 16:9 |
| 7 | `07_ground.png` | 01 | 16:9 |
| 8 | `08_props.png` | 01 | 16:9 |
| 9 | `09_ui_kit.png` | 01 | 16:9 |

共同要求（已寫進每段提示詞）：粗深色外框、純洋紅色（#FF00FF）背景、物件彼此不相碰、不要文字。洋紅背景是為了讓 Claude 能乾淨去背。

---

## 1. 主視覺（同時當主選單背景）`01_key_art.png`

```
Hand-painted cartoon game key art in the style of Kingdom Rush and Slay the Spire illustrations: thick dark outlines, bold shapes, rich warm colors, soft painterly shading.
Scene: night in front of a small Taiwanese village Tudigong (Earth God) temple with a red-tiled curved roof, glowing red lanterns and incense smoke. A cute but fierce stone guardian lion and a string of exploding red firecrackers defend the temple gate. In the background, a huge red horned Nian beast and a crowd of cartoon ghosts and a hopping jiangshi approach along a dirt road under a big moon.
Fun, family-friendly, festive Lunar New Year mood, not scary. Leave the upper-middle area of the sky fairly empty for a title. No text, no letters, no logo. 16:9.
```

---

## 2. 守護塔與廟 `02_towers.png`

```
Use image 1 as the art style reference (same outline thickness, colors and shading).
Draw a game sprite sheet of 8 separate objects in a 4x2 grid, evenly spaced, same scale, all in the same top-down 3/4 view, each fully visible and not touching:
1) a cute Chinese stone guardian lion statue on a small square base,
2) a wooden stand with a long hanging string of red firecrackers,
3) a round bagua mirror with an octagonal trigram frame on a short wooden post,
4) a Kinmen wind lion god statue (standing lion figure wearing a red cape),
5) a red paper lantern hanging from a short wooden pole, warm glow,
6) a bronze three-legged incense burner with incense sticks and gentle smoke,
7) a short grey stone tablet road ward (Shigandang) with abstract red brush strokes,
8) a small Taiwanese Earth God temple shrine with a red curved roof, gold trim and red lanterns, a bit larger than the others.
Flat solid pure magenta (#FF00FF) background, no shadow cast on the background, no ground, no text or readable characters.
Thick dark outlines, hand-painted cartoon game asset style.
```

---

## 3. 妖魔 `03_enemies.png`

```
Use image 1 as the art style reference (same outline thickness, colors and shading).
Draw a game sprite sheet of 6 different cartoon monsters in a 3x2 grid, evenly spaced, all walking toward the RIGHT, full body, same top-down 3/4 view, not touching:
1) a small mischievous green imp ghost with tiny horns (smallest),
2) a hopping jiangshi zombie in a Qing dynasty official robe and hat, arms stretched forward, a yellow paper talisman on its forehead with abstract red strokes,
3) a sly orange fox spirit with several fluffy tails, running fast,
4) a floating blue will-o'-the-wisp ghost flame with a cute face (no legs),
5) a lumpy purple goblin-like Wangliang mountain spirit with long arms,
6) a big Ghost King in dark purple underworld armor and a crown, glowing blue aura (largest of these six).
Cute and funny rather than scary, readable at small size.
Flat solid pure magenta (#FF00FF) background, no shadow cast on the background, no text.
Thick dark outlines, hand-painted cartoon game asset style.
```

---

## 4. 年獸 `04_nian.png`

```
Use image 1 as the art style reference.
Draw one big boss monster: the Nian beast from Chinese Lunar New Year legend: a huge red lion-like beast with a single golden horn, shaggy mane, big teeth, fierce but cartoony, walking toward the RIGHT, full body, top-down 3/4 view, centered.
Flat solid pure magenta (#FF00FF) background, no shadow cast on the background, no text.
Thick dark outlines, hand-painted cartoon game asset style.
```

---

## 5. 卡圖：守護類 `05_cards_guardians.png`

```
Use image 1 as the art style reference.
Draw 8 separate card illustrations in a 4x2 grid of equal landscape rectangles (each about 4:3), with a thin gap between them. Each is a full small painting with its own background, like Slay the Spire card art:
1) a stone guardian lion biting a little ghost,
2) a string of red firecrackers exploding with sparks,
3) a bagua mirror shooting a beam of golden light,
4) a Kinmen wind lion god statue blowing a strong gust of wind,
5) glowing red lanterns hanging in a night street,
6) an incense burner with swirling fragrant smoke and floating golden sparks,
7) a Shigandang stone tablet blocking a road at night, a ghost bumping into it,
8) an ornate card back design: red and gold pattern with a bagua symbol in the center.
No text, no letters, no readable characters. Thick dark outlines, hand-painted cartoon style.
```

## 6. 卡圖：法術類 `06_cards_spells.png`

附圖：01，以及第 5 張的成品（讓構圖和尺寸一致）。

```
Use image 1 as the art style reference and image 2 as the layout reference (same 4x2 grid, same frame sizes and gaps).
Draw 8 separate card illustrations in a 4x2 grid of equal landscape rectangles. Each is a full small painting with its own background:
1) a yellow paper talisman bursting into a big fireball,
2) a yellow talisman stuck on a frozen ghost, icy blue light,
3) a yellow talisman calling down purple lightning on monsters,
4) a hand throwing white salt that sparkles and makes a fox spirit visible,
5) gold joss paper burning in a metal burner, glowing embers,
6) a red-and-yellow peace charm amulet glowing softly over a small temple,
7) a hand shaking a bamboo cup of fortune sticks, one stick jumping out,
8) a festive night sky with fireworks over a temple roof.
No readable text or characters (talismans use abstract red brush strokes only). Thick dark outlines, hand-painted cartoon style.
```

---

## 7. 地面材質 `07_ground.png`

```
Use image 1 as the art style reference.
Draw 2 large square seamless tileable textures side by side, top-down view, flat lighting, no objects, no shadows:
1) left: lush cartoon grass ground with small flowers and subtle variation,
2) right: a packed dirt road with a few flat paving stones.
Both must tile seamlessly on all edges. Hand-painted cartoon game texture, no text.
```

---

## 8. 裝飾小物 `08_props.png`

```
Use image 1 as the art style reference.
Draw a sprite sheet of 12 small decorative props in a 4x3 grid, same top-down 3/4 view, each separate and not touching:
bamboo cluster, round bush, small rock pile, red paper scraps from firecrackers, small stone lantern, wooden fence piece, banyan tree (larger), tall grass tuft, clay jar, little shrine flag, mushroom ring, puddle.
Flat solid pure magenta (#FF00FF) background, no shadow cast on the background, no text.
Thick dark outlines, hand-painted cartoon game asset style.
```

---

## 9. 介面素材 `09_ui_kit.png`

```
Use image 1 as the art style reference.
Draw a game UI kit, elements arranged without overlap:
1) an empty vertical playing-card frame (about 5:7): ornate red lacquer and gold border in a Taiwanese temple style, an empty window in the upper half for art, an empty parchment text box in the lower half, a round empty gold coin slot in the top-left corner for the cost,
2) a wide empty button in red lacquer with a gold border,
3) the same button in dull grey (disabled),
4) a long empty horizontal panel bar in dark carved wood with gold trim (for the top status bar),
5) a small round empty gold medallion.
Flat solid pure magenta (#FF00FF) background, absolutely no text, letters or numbers. Hand-painted cartoon style, thick dark outlines.
```
