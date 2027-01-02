# Swap

A file converter that runs in the browser, at [swap.melkoh.dev](https://swap.melkoh.dev). Drop pictures, video, sound, documents, tables, subtitles, archives or fonts, choose a format and take the results. The sibling of [Snip](https://github.com/Melkoh02/video-editor) and [Snap](https://github.com/Melkoh02/snap), with the same look.

Files never leave your device.

## What it converts

| | Opens | Saves |
| --- | --- | --- |
| **Pictures** | JPG, PNG, WebP, AVIF, GIF, BMP, TIFF, ICO, JXL, SVG, HEIC, PSD, TGA, JP2, QOI, DDS, EXR, HDR, PCX, PNM, and camera RAW (CR2, CR3, NEF, ARW, DNG, RAF, ORF, RW2 and 17 more) | JPG, PNG, WebP, AVIF, GIF, BMP, TIFF, ICO, JXL, PDF |
| **Video** | MP4, WebM, MOV, MKV, TS | MP4, WebM, MOV, MKV, GIF, or only the sound |
| **Sound** | MP3, M4A, WAV, OGG, FLAC, AAC, AIFF | MP3, M4A, WAV, OGG, FLAC |
| **Documents** | Word (docx), HTML, Markdown, EPUB, TXT, ODT, RTF, PowerPoint (pptx), FB2 | PDF, Word, HTML, Markdown, EPUB, TXT |
| **PDFs** | PDF | One PDF of them all, one of each page, JPG or PNG pictures of the pages, or the text |
| **Tables** | CSV, TSV, Excel (xlsx), JSON, JSONL, YAML, TOML, XML, ODS | The same, except ODS |
| **Subtitles** | SRT, VTT, ASS, LRC, SBV | SRT, VTT, ASS, LRC, or only the text |
| **Archives** | ZIP, 7Z, RAR, TAR, GZ, XZ, BZ2, CAB, ISO | ZIP, TGZ, TAR |
| **Fonts** | TTF, OTF, WOFF, WOFF2, TTC | WOFF2, WOFF, TTF (or OTF, when the font is drawn that way) |

- A look at every result before you download it, and for pictures a comparison with the original
- Many files at once, with one zip to download
- Several pictures can become one PDF, several PDFs can be joined, and one can be taken apart into its pages
- Pictures no bigger than a size you choose, for places that have a limit
- Whole folders can be dropped
- Moving GIF and WebP pictures stay moving, and can become MP4 or WebM
- Quality and size, and photos can lose the place, date and camera they carry
- A video that already fits the format is copied rather than made again, so nothing is lost
- Install it as an app. Converters you have used also work without a connection

Documents keep their words, headings, lists, tables, links and pictures, not their exact layout, fonts or colours. A presentation becomes its words, tables and pictures, slide by slide. PDFs made from them can hold Latin, Greek and Cyrillic letters. Pictures a document only links to are left out rather than fetched.

Archives keep names, folders and dates. Those locked with a password don't open, and shortcuts inside (symbolic links) are left out.

What a browser can do with video depends on its own codecs. HEVC video, for example, only opens where the device can play it.

## Development

```sh
npm install
npm run dev
```

`npm run lint`, `npm test` and `npm run build` are the checks to pass before a commit.

| Folder | What is in it |
| --- | --- |
| `src/convert` | The formats and one engine for each kind of file. Runs in a worker |
| `src/ui` | The interface |
| `src/app-menu` | The menu with all the apps, behind the logo. A copy: the original is in [melkoh.dev](https://github.com/Melkoh02/melkoh.dev/tree/master/app-menu) |
| `src/preview.ts` | Turns a result into something the page can show |
| `src/queue.ts` | Hands files to the workers and stops them |

Pictures go through [ImageMagick](https://github.com/dlemstra/magick-wasm), video and sound through [Mediabunny](https://mediabunny.dev) and the browser's own codecs. Documents are read with [mammoth](https://github.com/mwilliamson/mammoth.js) and [unified](https://unifiedjs.com), and written with [docx](https://docx.js.org) and [pdfmake](https://pdfmake.org). [pdf-lib](https://pdf-lib.js.org) joins pictures into one PDF. PDFs are read with [PDF.js](https://mozilla.github.io/pdf.js/), archives with [libarchive.js](https://github.com/nika-begiashvili/libarchivejs), and WOFF2 fonts with [woff2-encoder](https://github.com/itskyedo/woff2-encoder). Each engine is fetched the first time a file needs it: about 5.6 MB for pictures.
