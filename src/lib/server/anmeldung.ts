import { Abgelehnt, meldeAn, namensSchluessel, type Konto } from './konten.ts';
import { limit, ZU_VIELE } from './limit.ts';

/**
 * Je Adresse und Name 5 Fehlversuche, je Adresse insgesamt 30. Ein Tippfehler sperrt so nur diesen Namen, auch
 * wenn am Spieltisch alle dieselbe Adresse haben.
 */
const jeName = limit(5);
const jeAdresse = limit(30);

export async function meldeAnMitLimit(adresse: string, name: string, passwort: string): Promise<Konto> {
	const schluessel = `${adresse}\n${namensSchluessel(name.slice(0, 200))}`;
	if (!jeAdresse.nimm(adresse) || !jeName.nimm(schluessel)) throw new Abgelehnt(ZU_VIELE);
	const konto = await meldeAn(name, passwort);
	jeAdresse.gibZurueck(adresse);
	jeName.vergiss(schluessel);
	return konto;
}
