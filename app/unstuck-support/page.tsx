import { pageMetadata } from "@/lib/site-settings";

// Imported from Page Builder: "Unstuck Support" ("/unstuck-support.html").
// The markup and CSS are the original page, kept as raw strings so it looks the
// same. Convert it to real components when asked (see AGENTS.md).
const PAGE_HTML = "\r\n  <header class=\"nav\">\r\n    <div class=\"wrap navin\"><a class=\"brand\" href=\"/\">ROBICS</a>\r\n      <nav class=\"navlinks\"><a href=\"/unstuck\">Unstuck</a><a href=\"/unstuck-privacy\">Adatvédelem</a></nav>\r\n      <span class=\"menu\">Támogatás</span>\r\n    </div>\r\n  </header>\r\n  <main class=\"section\">\r\n    <article class=\"wrap prose\">\r\n      <div class=\"eyebrow\">Unstuck</div>\r\n      <h1>Támogatás</h1>\r\n      <p class=\"lead\">Ha az alkalmazással kapcsolatban segítségre van szükséged, írj a Robics Studio címére.</p>\r\n      <div class=\"contact\">\r\n        <h2>Kapcsolat</h2>\r\n        <p>A gyorsabb ügyintézéshez írd meg az eszközöd típusát, az Android verzióját, az alkalmazás verzióját és a\r\n          tapasztalt jelenség rövid leírását. Személyes feladatlistát vagy érzékeny adatot ne küldj.</p><a class=\"btn\"\r\n          href=\"mailto:info@robics.store?subject=Unstuck%20támogatás\">info@robics.store</a>\r\n      </div>\r\n      <h2>Gyakori kérdések</h2>\r\n      <h3>Internet nélkül is működik?</h3>\r\n      <p>Igen. Az Unstuck alapvető működése offline. A Google Playen keresztüli vásárlás feldolgozásához azonban a\r\n        Google Play szolgáltatása hálózati kapcsolatot használ.</p>\r\n      <h3>Hol vannak az adataim?</h3>\r\n      <p>A feladatok, jegyzetek, használati előzmények és beállítások az eszköz helyi alkalmazástárolójában vannak. A\r\n        fejlesztő nem fér hozzájuk.</p>\r\n      <h3>Készíthetek biztonsági mentést?</h3>\r\n      <p>Igen. A Beállításokban exportálhatsz mentésfájlt az általad választott helyre.</p>\r\n      <h3>Hogyan törölhetek mindent?</h3>\r\n      <p>Használd a <em>Beállítások → Minden törlése</em> lehetőséget, vagy töröld az alkalmazást az eszközről.</p>\r\n      <h3>Egészségügyi alkalmazás?</h3>\r\n      <p>Nem. Az Unstuck produktivitási eszköz, nem terápia és nem orvostechnikai eszköz.</p>\r\n    </article>\r\n  </main>\r\n  <footer class=\"footer\">\r\n    <div class=\"wrap\"><a href=\"/\">robics.store</a> · <a href=\"mailto:info@robics.store\">info@robics.store</a>\r\n      · <a href=\"/unstuck-privacy\">Adatvédelem</a></div>\r\n  </footer>\r\n";

// The title and description can be changed in the editor's Settings.
export const metadata = pageMetadata("/unstuck-support", {"title":"Unstuck támogatás | ROBICS","description":"Hivatalos támogatási oldal az Unstuck alkalmazáshoz."});

export default function ImportedPage() {
  return (
    <>
      <div data-pb-page="" style={{ display: "contents" }} dangerouslySetInnerHTML={{ __html: PAGE_HTML }} />
    </>
  );
}
