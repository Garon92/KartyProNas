# Karty pro nás

Rodinná hra s otázkami pro mobil i počítač. Vyber si kartu z vějíře nebo nech hru jednu vylosovat. Na otázku odpoví každý po svém.

**[Hrát Karty pro nás](https://garon92.github.io/KartyProNas/)**

- **Hráči** umožňují zadat jména a zamíchat pořadí. Hra střídá, kdo kartu vybírá a začíná odpovídat. U každé otázky lze odškrtnout, kdo už odpověděl.
- **Kategorie** určují, ze kterých témat se losuje. V základním balíčku je 700 otázek v 7 kategoriích. Do dalšího zamíchání se neopakují. Losuje se nejdřív téma a pak karta, takže se témata střídají a vlastní otázky přicházejí stejně často jako ostatní. Odkaz s názvem kategorie z `cards.js` za křížkem, třeba `…/#fantazie`, otevře balíček jen z ní a uložený výběr nezmění.
- **Nastavení** umožňuje přidat vlastní otázky, zamíchat balíček a zobrazit nápovědu.
- Listovat lze tlačítky, šipkami na klávesnici i tahem po otočené kartě. Pokud prohlížeč nabízí český hlas, může otázku přečíst nahlas.
- Jména, zaškrtnutí, vlastní otázky, výběr kategorií a historie tahů zůstávají v prohlížeči. Po prvním načtení funguje hra i bez internetu.
- Dokud je otázka otevřená, displej nezhasne (nejdéle 15 minut bez doteku). Když se stránka mezitím zavře, do 6 hodin se otevře na stejné kartě.

## Úpravy

Otázky jsou v [cards.js](cards.js). Stačí připsat řádek do příslušné kategorie. Po změně souborů zvyš číslo verze v [sw.js](sw.js) a případné nové soubory přidej do seznamu `ASSETS`, aby se aktualizovala i offline verze.

Pro místní spuštění použij `python3 -m http.server 8000` a otevři [localhost:8000](http://localhost:8000/).

Písma [Fredoka](fonts/LICENSE-fredoka.txt) a [Nunito](fonts/LICENSE-nunito.txt) jsou licencována pod SIL Open Font License 1.1. Fredoka nemá všechna česká písmena, proto je jen v názvu hry a nadpisu „Vyber si kartu“.
