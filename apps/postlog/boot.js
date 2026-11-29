/* postlog : capteurs de la Bangle.js 2 vers le téléphone (2026-11-29).
 *
 * Code de démarrage sans écran. Toutes les 10 s, une ligne CSV résume
 * l'accéléromètre (moyennes x/y/z, norme, écart type de la norme, part
 * des échantillons qui s'écartent de 1 g de plus de 0,05 g), les pas
 * comptés pendant la période, le baromètre (pression, altitude,
 * température), la HR si le capteur est déjà allumé par une autre
 * appli, la batterie et l'état verrouillé.
 *
 * Toutes les 60 s, les lignes en attente partent vers Gadgetbridge en
 * message « intent » ; Gadgetbridge (réglage « Allow Intents » de
 * l'appareil Bangle.js) les relaie en broadcast explicite à l'appli
 * compagnon fr.alpaga.polarhrv (BangleReceiver), qui les écrit dans
 * /sdcard/Documents/bangle/bangle_AAAA-MM-JJ.csv. Hors connexion, les
 * lignes restent en mémoire (MAX_ATTENTE au plus, les plus anciennes
 * sont perdues) et partent à la reconnexion.
 */
(function () {
  var PERIODE = 10000, ENVOI = 60000, MAX_ATTENTE = 120, PAR_MSG = 12;
  var ENTETE = "timestamp,ts_epoch,n,x_moy,y_moy,z_moy,mag_moy,mag_et," +
    "frac_mvt,pas,pression_hpa,altitude_m,temp_c,hr,hr_conf,batterie,verrouille";
  var a, pas = 0, hr = "", hrConf = "", attente = [];
  var baro = {p: "", alt: "", t: ""};

  function raz() { a = {n: 0, x: 0, y: 0, z: 0, m: 0, m2: 0, mv: 0}; }
  raz();

  Bangle.on("accel", function (e) {
    a.n++; a.x += e.x; a.y += e.y; a.z += e.z;
    a.m += e.mag; a.m2 += e.mag * e.mag;
    if (Math.abs(e.mag - 1) > 0.05) a.mv++;
  });
  Bangle.on("step", function () { pas++; });
  Bangle.on("HRM", function (h) { hr = h.bpm; hrConf = h.confidence; });

  function d2(v) { return (v < 10 ? "0" : "") + v; }
  function horodatage(d) {   // heure locale, comme les autres CSV
    return d.getFullYear() + "-" + d2(d.getMonth() + 1) + "-" + d2(d.getDate()) +
      "T" + d2(d.getHours()) + ":" + d2(d.getMinutes()) + ":" + d2(d.getSeconds());
  }
  function r(v, k) { return Math.round(v * k) / k; }

  function mesurerBaro() {
    if (!Bangle.getPressure) return;
    Bangle.getPressure().then(function (b) {
      if (!b) return;
      baro = {p: r(b.pressure, 1000), alt: r(b.altitude, 100), t: r(b.temperature, 10)};
    }).catch(function () {});
  }

  function ligne() {
    var d = new Date(), n = a.n, l;
    if (n) {
      var mm = a.m / n, var2 = a.m2 / n - mm * mm;
      l = [horodatage(d), Math.round(d.getTime() / 1000), n,
        r(a.x / n * 1000, 1), r(a.y / n * 1000, 1), r(a.z / n * 1000, 1),
        r(mm * 1000, 1), r(Math.sqrt(var2 > 0 ? var2 : 0) * 1000, 1),
        r(a.mv / n, 100)];
    } else {
      l = [horodatage(d), Math.round(d.getTime() / 1000), 0, "", "", "", "", "", ""];
    }
    l.push(pas, baro.p, baro.alt, baro.t, hr, hrConf, E.getBattery(),
      Bangle.isLocked() ? 1 : 0);
    attente.push(l.join(","));
    if (attente.length > MAX_ATTENTE) attente.shift();
    raz(); pas = 0; hr = ""; hrConf = "";
    mesurerBaro();   // valeur prise pour la ligne suivante
  }

  function connecte() {
    try { return NRF.getSecurityStatus().connected; } catch (e) { return false; }
  }

  function envoyer() {
    if (!attente.length || !connecte()) return;
    while (attente.length) {
      var lot = attente.slice(0, PAR_MSG);
      try {
        Bluetooth.println("");
        Bluetooth.println(JSON.stringify({
          t: "intent", target: "broadcastreceiver",
          action: "fr.alpaga.polarhrv.BANGLE",
          package: "fr.alpaga.polarhrv",
          "class": "fr.alpaga.polarhrv.BangleReceiver",
          extra: {csv: lot.join("\n"), entete: ENTETE}
        }));
      } catch (e) { return; }   // nouvel essai à l'envoi suivant
      attente = attente.slice(lot.length);
    }
  }

  mesurerBaro();
  setInterval(ligne, PERIODE);
  setInterval(envoyer, ENVOI);
  NRF.on("connect", function () { setTimeout(envoyer, 5000); });
})();
