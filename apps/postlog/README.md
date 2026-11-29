# Postlog

Code de démarrage sans écran. Toutes les 10 s, une ligne CSV résume
l'accéléromètre, les pas, le baromètre, la boussole, les gestes du
poignet, la charge, la batterie et l'état verrouillé. Toutes les minutes, les lignes partent
vers Gadgetbridge en message `intent`
(action `fr.alpaga.polarhrv.BANGLE`, extra `csv`).

Prérequis Gadgetbridge : réglages de l'appareil Bangle.js,
« Allow Intents » activé.

Colonnes : `timestamp,ts_epoch,n,x_moy,y_moy,z_moy,mag_moy,mag_et,
frac_mvt,pas,pression_hpa,altitude_m,mag_x,mag_y,mag_z,cap_deg,twist,
face_up,en_charge,batterie,verrouille` (accéléromètre en mg, boussole
brute, cap vide si non calibrée).
