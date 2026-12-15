// Approximate the hemisphere from the representative city in IANA zone.tab.
// Include older names that browsers still return (e.g. America/Buenos_Aires).
const southernZones = new Set(`
  Africa/Blantyre Africa/Brazzaville Africa/Bujumbura Africa/Dar_es_Salaam
  Africa/Gaborone Africa/Harare Africa/Johannesburg Africa/Kigali Africa/Kinshasa
  Africa/Luanda Africa/Lubumbashi Africa/Lusaka Africa/Maputo Africa/Maseru
  Africa/Mbabane Africa/Nairobi Africa/Windhoek
  America/Araguaina America/Asuncion America/Bahia America/Belem America/Buenos_Aires
  America/Campo_Grande America/Catamarca America/Cordoba America/Coyhaique
  America/Cuiaba America/Eirunepe America/Fortaleza America/Guayaquil America/Jujuy
  America/La_Paz America/Lima America/Maceio America/Manaus America/Mendoza
  America/Montevideo America/Noronha America/Porto_Velho America/Punta_Arenas
  America/Recife America/Rio_Branco America/Santarem America/Santiago America/Sao_Paulo
  Asia/Dili Asia/Jakarta Asia/Jayapura Asia/Makassar Asia/Pontianak
  Atlantic/South_Georgia Atlantic/St_Helena Atlantic/Stanley
  Indian/Antananarivo Indian/Chagos Indian/Christmas Indian/Cocos Indian/Comoro
  Indian/Kerguelen Indian/Mahe Indian/Mauritius Indian/Mayotte Indian/Reunion
  Pacific/Apia Pacific/Auckland Pacific/Bougainville Pacific/Chatham Pacific/Easter
  Pacific/Efate Pacific/Enderbury Pacific/Fakaofo Pacific/Fiji Pacific/Funafuti
  Pacific/Galapagos Pacific/Gambier Pacific/Guadalcanal Pacific/Kanton Pacific/Marquesas
  Pacific/Nauru Pacific/Niue Pacific/Norfolk Pacific/Noumea Pacific/Pago_Pago
  Pacific/Pitcairn Pacific/Port_Moresby Pacific/Rarotonga Pacific/Tahiti
  Pacific/Tongatapu Pacific/Wallis
`.trim().split(/\s+/));

export const seasons = ["Winter", "Spring", "Summer", "Autumn"] as const;

export function localScene(now: Date, zone: string) {
  const south = /^(Australia|Antarctica|America\/Argentina)\//.test(zone) || southernZones.has(zone);
  // Meteorological seasons begin in December, March, June and September.
  const month = (now.getMonth() + (south ? 6 : 0)) % 12;
  const season = seasons[Math.floor(((month + 1) % 12) / 3)];
  const hour = now.getHours();
  const time = hour < 5 || hour >= 20 ? "night"
    : hour < 12 ? "morning"
    : hour < 17 ? "afternoon"
    : "evening";
  return { season, time };
}
