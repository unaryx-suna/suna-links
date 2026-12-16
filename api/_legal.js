// W-447 legal name (Brian 16 Dec via Dex 18:3x: 'include our legal business name on the website especially the footer').
// ONE source for every public app.unaryx.com page: '© 2026 <name>' on its own line, then the registered address,
// 14 px in the secondary colour. unaryx.com has the same constants in unaryx-site api/_lib/shell.js.
export const COMPANY_NAME = 'UNARYX SDN. BHD. (202601049919 (1712014-D))';
export const COMPANY_ADDRESS = '1-19-03, Menara Bangkok Bank, Laman Sentral Berjaya, No. 105, Jalan Ampang, 50450 Kuala Lumpur';
export const COMPANY_YEAR = 2026;
/** The two lines as a block; every public page ends with exactly one. */
export const LEGAL = `<div class="legal"><p>© ${COMPANY_YEAR} ${COMPANY_NAME}</p><p>${COMPANY_ADDRESS}</p></div>`;
/** Its CSS: secondary colour, 14 px, readable on the dark pages (white 70 % on #0f1110 is about 11:1). */
export const LEGAL_CSS = '.legal{margin:18px auto 0;padding:0 16px 28px;max-width:640px;text-align:center;color:rgba(255,255,255,.7);font-size:14px;line-height:1.5}.legal p{margin:0}.legal p+p{margin-top:2px;text-wrap:pretty}';
