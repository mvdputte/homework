// Eigen lijntekeningen en stickers (SVG)
const B="#7A1F35", T="#A76D4D", O="#C2B280", W="#FFFDF9", C="#5B3A29", Z="#C9C7C2", S="#E4CDAF";
const hart=(x,y,s=1,f=B)=>`<path class="h" transform="translate(${x} ${y}) scale(${s})" d="M0 4C-6-1-4-6-1-5 0-5 0-3 0-3 0-3 1-5 2-5 5-5 6-1 0 4Z" fill="${f}" stroke="none"/>`;
const I={
 lippenstift:`<path d="M27 28V15C29 11 34 8 38 6V28Z" fill="${B}"/><path d="M24 28H41V39H24Z" fill="${W}"/><path d="M21 39H44V58H21Z" fill="${O}"/><path d="M27 43V54M24 33H41"/>${hart(52,18,1.1)}`,
 spiegel:`<path d="M29 40 28 56C28 61 37 61 36 56L35 40Z" fill="${T}"/><ellipse cx="32" cy="23" rx="16" ry="18" fill="${W}"/><ellipse cx="32" cy="23" rx="11.5" ry="13.5"/><path d="M26 21 32 14M27 28 38 16"/>${hart(54,42,1)}`,
 kader:`<path d="M23 14 32 5 41 14"/><path d="M9 14H55V52H9Z" fill="${O}"/><path d="M15 20H49V46H15Z" fill="${W}"/><path d="M15 41C21 32 26 32 31 39 36 31 43 31 49 38"/><circle cx="41" cy="27" r="3.4" fill="${B}" stroke="none"/>`,
 krant:`<path d="M7 13H42V54H12C8 54 7 51 7 48Z" fill="${W}"/><path d="M13 20H36M13 27H23V37H13ZM28 28H36M28 33H36M13 43H33M13 48H31"/><path d="M36 38H55V46C55 58 36 58 36 46Z" fill="${T}"/><path d="M55 41C62 40 61 50 54 49M42 33C39 30 44 28 41 24M49 33C46 30 51 28 48 24"/>`,
 handtas:`<path d="M19 28C18 8 39 8 38 28"/><path d="M11 28H46L51 55H6Z" fill="${T}"/><path d="M11 28C16 43 41 43 46 28Z" fill="${W}"/>${hart(28.5,39,.9)}<circle cx="52" cy="49" r="7.5" fill="${O}"/><circle cx="46" cy="55" r="5.5" fill="${W}"/><path d="M52 46V52"/>`,
 platen:`<path d="M8 8H56V42H8Z" fill="${W}"/><circle cx="27" cy="25" r="13" fill="${C}"/><circle cx="27" cy="25" r="4.5" fill="${B}"/><path d="M49 14V27L41 33"/><circle cx="49" cy="13" r="2.4"/><path d="M6 42H52V50H6Z" fill="${T}"/><path d="M11 50H58V58H11Z" fill="${O}"/><path d="M13 42V50M51 50V58"/>`,
 kaars:`<path d="M18 21C12 17 17 11 18 5 23 11 25 17 18 21Z" fill="${B}"/><path d="M18 21V27M11 27H26V53H11Z" fill="${W}"/><path d="M5 54H31"/><path d="M34 21H58V55H34Z" fill="${O}"/><path d="M31 27H37M31 34H37M31 41H37M31 48H37M43 30H53M43 36H53M43 42H50"/>`,
 kop:`<path d="M10 25H45V35C45 54 10 54 10 35Z" fill="${W}"/><path d="M45 29C57 26 56 43 43 42M5 55H51"/><path d="M20 19C16 15 23 12 19 7M34 19C30 15 37 12 33 7"/>${hart(27.5,37,1.3)}`,
 boek:`<path d="M32 18C25 11 15 11 6 13V50C15 48 25 49 32 55 39 49 49 48 58 50V13C49 11 39 11 32 18Z" fill="${W}"/><path d="M32 18V55M12 22C17 21 22 22 26 24M12 30C17 29 22 30 26 32M38 24C42 22 47 21 52 22"/><path d="M43 12V34L47 30 51 34V12Z" fill="${B}"/>`,
 koptelefoon:`<path d="M12 40V33C12 5 52 5 52 33V40"/><path d="M7 37H17V55H12C5 55 5 40 7 37ZM57 37H47V55H52C59 55 59 40 57 37Z" fill="${T}"/>${hart(32,39,1.4)}`,
 tv:`<path d="M22 7 32 19 43 6"/><path d="M7 20H57V53H7Z" fill="${O}"/><path d="M12 25H44V48H12Z" fill="${W}"/><path d="M24 30V43L35 36.500Z" fill="${B}"/><circle cx="50.500" cy="30" r="2"/><circle cx="50.500" cy="38" r="2"/><path d="M16 53 13 59M48 53 51 59"/>`
};
export const icoon=n=>`<svg class="ic" viewBox="0 0 64 64" fill="none" stroke="${C}" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n]}</svg>`;
export const hartje=`<svg class="hart" viewBox="-7 -7 14 13" aria-hidden="true">${hart(0,0,1)}</svg>`;

/* ---------- stickers ---------- */
const tulp=(x,y,f)=>`<path transform="translate(${x} ${y})" d="M-9-9C-11 5-6 10 0 10 6 10 11 5 9-9L4-3 0-12-4-3Z" fill="${f}"/>`;
const ST={
 strik:`<path d="M37 42 22 68 33 64 39 71 42 45ZM43 42 58 68 47 64 41 71 38 45Z" fill="${B}"/><path d="M38 35C28 16 8 15 8 29 8 47 28 48 38 42ZM42 35C52 16 72 15 72 29 72 47 52 48 42 42Z" fill="${B}"/><rect x="34" y="31" width="12" height="15" rx="5" fill="${B}"/><path d="M15 27C22 28 28 32 33 37M65 27C58 28 52 32 47 37"/>`,
 discobal:`<path d="M40 22V7"/><circle cx="40" cy="46" r="25" fill="${Z}"/><path d="M29 36H40V46H27ZM52 46H64C64 50 63 54 61 57H51Z" fill="${W}"/><path d="M40 46H53V57H40Z" fill="${B}"/><path d="M40 21V71M15 46H65M19 35H61M19 57H61M40 21C22 32 22 60 40 71M40 21C58 32 58 60 40 71"/>`,
 kersen:`<path d="M27 46C31 31 40 20 50 13M53 47C54 33 53 22 50 13"/><path d="M50 13C57 5 68 9 72 18 63 24 54 21 50 13Z" fill="${O}"/><circle cx="26" cy="56" r="13" fill="${B}"/><circle cx="54" cy="58" r="12.500" fill="${B}"/><path d="M19 54C19 50 22 48 25 48M47 56C47 52 50 50 53 50" stroke="${W}"/>`,
 tulpen:`<path d="M40 70C38 52 28 40 22 30M40 70V28M40 70C42 52 52 42 58 32"/><path d="M39 66C26 62 22 54 20 46 32 48 38 56 39 66ZM41 66C54 62 58 54 60 48 48 50 42 56 41 66Z" fill="${O}"/>${tulp(20,24,T)}${tulp(60,26,T)}${tulp(40,19,B)}`,
 ster:`<path d="M40 7 49 30 73 31 54 46 61 70 40 56 19 70 26 46 7 31 31 30Z" fill="${Z}"/><path d="M40 20 45 35 59 36M40 20 35 35 26 35" stroke="${W}"/>`,
 schelp:`<path d="M31 60 25 70H55L49 60Z" fill="${T}"/><path d="M40 64C24 62 8 46 10 30 14 30 16 27 18 22 23 23 26 20 29 14 34 17 37 15 40 10 43 15 46 17 51 14 54 20 57 23 62 22 64 27 66 30 70 30 72 46 56 62 40 64Z" fill="${S}"/><path d="M40 62V18M37 61C30 48 27 36 28 23M43 61C50 48 53 36 52 23M34 60C24 50 18 42 16 34M46 60C56 50 62 42 64 34"/>`
};
export const sticker=(n,k="")=>`<svg class="sticker ${k}" viewBox="-4 -4 88 88" fill="none" stroke="${C}" stroke-width="1.500" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><g class="rand">${ST[n]}</g><g>${ST[n]}</g></svg>`;

export const STICKERS = Object.keys(ST);
