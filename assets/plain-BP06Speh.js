function e(t){return t.type===`break`?`
`:t.type===`image`?t.alt??``:`value`in t?t.type===`html`?``:t.value:`children`in t?t.children.map(e).join(``):``}const t=(e,t)=>e.split(`
`).map((e,n)=>(n?` `.repeat(t.length):t)+e).join(`
`);function n(r){switch(r.type){case`list`:return r.children.map((e,i)=>{let a=e.checked===!0?`☑ `:e.checked===!1?`☐ `:r.ordered?`${(r.start??1)+i}. `:`- `;return t(e.children.map(n).filter(Boolean).join(`
`),a)}).join(`
`);case`blockquote`:return t(r.children.map(n).join(`

`),`  `);case`table`:return r.children.map(t=>t.children.map(t=>e(t).replace(/\s+/g,` `)).join(`	`)).join(`
`);case`thematicBreak`:return`* * *`;default:return e(r)}}const r=e=>`${e.children.map(n).filter(e=>e.trim()).join(`

`)}
`;export{e as t,r as writePlain};