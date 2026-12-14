HAPPY REPAIRING CENTER – ISBEDDELADA LAGU DARAY

Waxyaabaha cusub:
1. Reports: dooro From/To, samee report, daabac/Save as PDF, ama CSV export.
2. Expenses: ku dar, wax ka beddel, raadi, oo tirtir kharashaadka. Waxaa jira category, description, amount, date, payment method iyo note.
3. Global Search: sanduuqa Search all pages wuxuu ka muuqdaa dashboard layout-ka, wuxuuna raadiyaa repairs, payments, spare parts, products iyo expenses.
4. Cancelled Jobs & Payments: shaqada ama payment-ka waa la cancel-gareyn karaa iyadoo la qorayo sababta. Payment-ka waxaa lagu dooran karaa Refund ama No Refund. Cancelled records lama tirtirayo.

MUHIIM – DATABASE MIGRATION
Ka hor inta aan features-kan la isticmaalin, ku socodsii faylkan database-ka PostgreSQL/Neon:
 database/migrations/20261213_add_expenses_cancellations.sql

Habka Neon:
- Fur Neon SQL Editor.
- Ku dheji dhammaan SQL-ka faylka migration-ka.
- Riix Run.
- Dib u bilow backend-ka iyo frontend-ka.

Backend:
 cd backend
 npm install
 npm start

Frontend:
 cd frontend
 npm install
 npm run dev

Refund:
System-ku wuxuu diiwaangeliyaa refund-ka la doortay iyo lacagta la celinayo; ma aha adeeg lacag-bixin oo si toos ah lacagta uga wareejiya akoon. Lacagta dhabta ah waa in lagu celiyaa habka lacag-bixinta ee ganacsigu isticmaalo.

Fiiro gaar ah:
- Samee backup database ka hor migration.
- ZIP-kan wuxuu ku salaysan yahay mashruucii labaad ee Next.js + Node.js + PostgreSQL.
- Backend JavaScript files waxaa lagu hubiyey node --check. Next.js production build lama xaqiijin karin deegaanka diyaarinta, sababtoo ah Next.js wuxuu u baahday inuu soo dejiyo Linux SWC binary, internet-kuna ma furnayn.


CUSBOONAYSIIN – 14 Diseembar 2026
Migration cusub ma jiro. Haddii aadan weli socodsiin database/migrations/20261213_add_expenses_cancellations.sql, hadda socodsii.

- Cancel: waxaa ka baxa foom leh sababta iyo doorashada Refund / No Refund. "Keep it" waxba ma beddelo.
- Shaqada la cancel-gareeyay dib looma furi karo, lama tirtiri karo, lacagna laguma shubi karo. Spare part-kii stock-ga ayuu ku noqonayaa.
- Report: refund-ka mar keliya ayaa la jarayaa. Haddii SHAQO dhan la cancel-gareeyo oo la doorto "No Refund", lacagtu dukaanka ayay u hartaa (waa la tirinayaa). Haddii PAYMENT keliya la cancel-gareeyo "No Refund", waa gelin khaldan (lama tirinayo).
- Report: Today / This Month / This Year, liiska Refunds, wadarta kharashka category walba, CSV iyo Print oo nadiif ah.
- Expenses: taariikhdu dib uma dhacayso marka wax laga beddelo.
- Search: natiijada markaad riixdo waxay furaysaa record-ka saxda ah; "#12" waxay raadisaa lambarka.
