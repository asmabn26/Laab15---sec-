# LAB 15 — Analyse Dynamique Android : Inspection TLS/HTTPS et Gestion du SSL Pinning

## 1. Présentation du laboratoire

Ce laboratoire a pour objectif de réaliser une analyse dynamique d’une application Android afin d’inspecter son trafic HTTPS et de tester le contournement du SSL Pinning dans un environnement contrôlé.

L’application utilisée dans ce lab est une application pédagogique conçue pour tester plusieurs mécanismes TLS/SSL Pinning :

```text
Application : SSL Pinning Demo
Package     : tech.httptoolkit.pinning_demo
```

L’analyse a été réalisée avec :

* **Frida** pour l’instrumentation dynamique ;
* **frida-server** côté Android ;
* **Burp Suite** comme proxy TLS ;
* **ADB** pour communiquer avec l’émulateur ;
* **PowerShell** comme terminal principal ;
* un **émulateur Android emulator-5554**.

L’objectif n’était pas de contourner toutes les protections possibles, mais de démontrer que plusieurs mécanismes de SSL Pinning peuvent être analysés et neutralisés dans un cadre légal et pédagogique.

---

## 2. Avertissement éthique

Ce lab a été réalisé uniquement dans un environnement de test autorisé.
Les techniques présentées ici doivent être utilisées seulement dans les cas suivants :

* application personnelle ;
* application pédagogique ;
* audit autorisé ;
* environnement de formation ;
* test de sécurité encadré.

Aucune application réelle non autorisée n’a été attaquée.
Aucune donnée sensible n’a été interceptée.

---

## 3. Organisation du dossier

Le dossier du lab contient les scripts Frida ainsi qu’un dossier de captures.

```text
LAB15--SSL--Pinning/
│
├── captures/
│   ├── 11.png
│   ├── 22.png
│   ├── 33.png
│   ├── 44.png
│   ├── 55.png
│   ├── 66.png
│   ├── 77.png
│   ├── 88.png
│   ├── 99.png
│   ├── 1010.png
│   ├── 1111.png
│   ├── 1212.png
│   ├── 1313.png
│   ├── 1414.png
│   ├── 1515.png
│   └── 1616.png
│
├── sslpin_bypass_universal.js
├── sslpin_okhttp_fix.js
└── sslpin_bypass_native.js
```

Cette structure permet de garder les preuves du lab et les scripts utilisés dans un même dossier.

---

## 4. Vérification de Python et pip

La première étape a été de vérifier que Python et pip étaient installés sur la machine Windows.

Commandes utilisées :

```powershell
python --version
pip --version
```

Résultat obtenu :

```text
Python 3.12.10
pip 26.1.1
```

Cette étape est nécessaire car Frida côté PC est installé avec `pip`.

![Vérification de Python et pip](captures/11.png)

---

## 5. Vérification de ADB et de l’émulateur

Ensuite, j’ai vérifié que ADB était disponible et que l’émulateur Android était bien détecté.

Commandes utilisées :

```powershell
$ADB = "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe"
& $ADB version
& $ADB devices
```

Résultat obtenu :

```text
Android Debug Bridge version 1.0.41
emulator-5554    device
```

L’émulateur `emulator-5554` est bien reconnu avec l’état `device`, ce qui confirme que la communication entre le PC et Android fonctionne correctement.

![Vérification ADB et détection de l’émulateur](captures/22.png)

---

## 6. Vérification de Frida et identification des applications

Après installation de Frida, j’ai listé les applications présentes sur l’émulateur avec :

```powershell
frida-ps -Uai
```

Cette commande permet de vérifier que Frida communique correctement avec l’émulateur et qu’il peut lister les processus et applications Android.

Dans la liste, l’application cible apparaît sous le nom :

```text
SSL Pinning Demo
tech.httptoolkit.pinning_demo
```

![Liste des applications avec Frida](captures/33.png)

---

## 7. Configuration du proxy Android

Pour intercepter le trafic HTTPS, j’ai configuré l’émulateur afin qu’il utilise Burp Suite comme proxy.

Comme l’émulateur Android accède au PC hôte via l’adresse `10.0.2.2`, le proxy a été configuré sur :

```text
10.0.2.2:8080
```

Commande utilisée :

```powershell
& $ADB shell settings put global http_proxy 10.0.2.2:8080
```

![Configuration du proxy Android](captures/44.png)

La configuration a ensuite été vérifiée avec :

```powershell
& $ADB shell settings get global http_proxy
```

Résultat obtenu :

```text
10.0.2.2:8080
```

![Vérification du proxy Android](captures/55.png)

---

## 8. Installation du certificat Burp

Pour que Burp Suite puisse inspecter le trafic HTTPS, il faut installer son certificat CA dans Android.

Dans l’émulateur, je suis allé dans :

```text
Settings > Security > Encryption & credentials > Install a certificate
```

Puis j’ai choisi :

```text
CA certificate
```

![Menu d’installation du certificat CA](captures/66.png)

Le certificat Burp a été téléchargé dans le dossier `Download`.
Au départ, il s’appelait :

```text
buirp.cer
```

Je l’ai renommé en :

```text
burplab15.cer
```

Commande utilisée :

```powershell
& $ADB shell mv /sdcard/Download/buirp.cer /sdcard/Download/burplab15.cer
```

Dans le gestionnaire de fichiers Android, le certificat `burplab15.cer` est bien visible.

![Fichier du certificat Burp dans Downloads](captures/77.png)

---

## 9. Test initial du proxy avec le navigateur

Avant de tester l’application SSL Pinning Demo, j’ai vérifié que le proxy fonctionnait avec le navigateur de l’émulateur.

J’ai ouvert un site HTTPS depuis Android afin de confirmer que le trafic passait bien par Burp Suite.

![Test de navigation HTTPS depuis l’émulateur](captures/88.png)

Dans Burp Suite, le trafic HTTPS apparaît dans :

```text
Proxy > HTTP history
```

On observe plusieurs requêtes générées depuis l’émulateur, ce qui confirme que le proxy est correctement configuré.

![Trafic HTTPS visible dans Burp Suite](captures/99.png)

---

## 10. Identification précise de l’application cible

Pour retrouver rapidement l’application cible, j’ai utilisé un filtre PowerShell sur la sortie de `frida-ps`.

Commande utilisée :

```powershell
frida-ps -Uai | Select-String -Pattern "pinning|ssl|https|demo|okhttp"
```

Résultat obtenu :

```text
SSL Pinning Demo
tech.httptoolkit.pinning_demo
```

Cette étape confirme que le package exact à utiliser avec Frida est :

```text
tech.httptoolkit.pinning_demo
```

![Identification du package SSL Pinning Demo](captures/1010.png)

---

## 11. Problème rencontré avec le mode spawn Frida

Au début, j’ai essayé de lancer l’application directement avec Frida en mode spawn :

```powershell
frida -U -f tech.httptoolkit.pinning_demo -l .\sslpin_bypass_universal.js
```

Mais cette méthode a affiché l’erreur suivante :

```text
Failed to spawn: unable to locate android.os.Process.setArgV0() slot
```

Pour contourner ce problème, j’ai utilisé une autre méthode :

1. lancer l’application normalement ;
2. récupérer son PID ;
3. attacher Frida au processus actif.

Commandes utilisées :

```powershell
& $ADB shell monkey -p tech.httptoolkit.pinning_demo -c android.intent.category.LAUNCHER 1

$PID_APP = (& $ADB shell pidof tech.httptoolkit.pinning_demo).Trim()

frida -U -p $PID_APP -l .\sslpin_bypass_universal.js
```

Cette méthode a fonctionné correctement.

---

## 12. Injection du script sslpin_bypass_universal.js

Le script principal utilisé est :

```text
sslpin_bypass_universal.js
```

Il vise plusieurs composants Java liés à la validation TLS :

* `SSLContext.init`
* `TrustManager`
* `com.android.org.conscrypt.TrustManagerImpl`
* `OkHttp CertificatePinner`
* `WebViewClient`

Après l’attachement au processus de l’application, Frida a affiché les messages suivants :

```text
[+] Script SSL Pinning Bypass chargé
[+] SSL bypass: SSLContext.init patché
[+] SSL bypass: com.android.org.conscrypt.TrustManagerImpl patché
[+] SSL bypass: OkHttp CertificatePinner patché
[+] SSL bypass: WebViewClient patché
[+] Universal SSL pinning bypass installé
```

Ces logs montrent que les hooks ont bien été injectés dans l’application.

![Injection du script sslpin\_bypass\_universal.js](captures/1111.png)

---

## 13. Test complémentaire avec sslpin_okhttp_fix.js

Pour renforcer le bypass sur les cas liés à OkHttp, j’ai également testé un script complémentaire :

```text
sslpin_okhttp_fix.js
```

Ce script cible notamment :

* `okhttp3.CertificatePinner`
* `check`
* `check$okhttp`
* `okhttp3.internal.tls.OkHostnameVerifier`

L’injection a affiché les logs suivants :

```text
[+] OkHttp SSL pinning bypass loaded
[+] OkHttp CertificatePinner patched
[+] OkHttp hostname verifier patched
[+] OkHttp bypass installed
```

Cette étape montre que des hooks OkHttp supplémentaires ont été chargés.
Cependant, certains tests OkHttp peuvent rester instables ou nécessiter une adaptation selon la version de la bibliothèque utilisée par l’application.

![Injection du script OkHttp complémentaire](captures/1212.png)

---

## 14. Résultat dans l’application SSL Pinning Demo

Après l’injection du script Frida, plusieurs boutons de test sont passés en vert dans l’application.

Les tests réussis visibles sont :

```text
CONFIG-PINNED REQUEST
CONTEXT-PINNED REQUEST
VOLLEY PINNED REQUEST
TRUSTKIT PINNED REQUEST
APPMATTUS + RAW TLS CT
```

Ces résultats prouvent que plusieurs mécanismes de SSL Pinning ont été contournés avec succès.

Tous les boutons ne sont pas forcément passés en vert.
Cela est normal, car certains tests utilisent d’autres mécanismes, comme HTTP/3, Certificate Transparency ou des vérifications natives plus spécifiques.

L’objectif du lab est donc atteint : plusieurs protections TLS/SSL Pinning ont été neutralisées et le trafic HTTPS a pu être inspecté dans Burp.

![Résultat des tests dans SSL Pinning Demo](captures/1313.png)

---

## 15. Validation avec Burp Suite

Dans Burp Suite, les requêtes HTTPS générées pendant les tests de l’application sont visibles dans l’onglet :

```text
Proxy > HTTP history
```

On observe notamment du trafic lié à des domaines de test TLS comme :

```text
sha256.badssl.com
ecc384.badssl.com
```

Ces domaines sont utilisés par l’application pour vérifier différents comportements TLS et certificats.

Cette capture confirme que le trafic HTTPS de l’application est bien passé par Burp Suite après configuration du proxy et injection Frida.

![Validation du trafic HTTPS de l’application dans Burp](captures/1414.png)

---

## 16. Test avancé avec le script natif

Une partie avancée du lab consistait à tester un script natif :

```text
sslpin_bypass_native.js
```

Au début, le script natif a généré l’erreur suivante :

```text
TypeError: not a function
```

Cette erreur venait de l’utilisation d’une ancienne syntaxe Frida basée sur :

```javascript
Module.findExportByName(...)
```

Comme j’utilise Frida 17.10.1, le script a été corrigé pour utiliser une syntaxe compatible avec cette version.

Après correction, le script natif a trouvé et hooké les fonctions suivantes :

```text
SSL_get_verify_result
X509_verify_cert
```

Les logs Frida montrent :

```text
[+] Native SSL bypass Frida 17 loaded
[+] Found SSL_get_verify_result in libssl.so
[+] Hook installed on SSL_get_verify_result
[+] Found X509_verify_cert in libcrypto.so
[+] Hook installed on X509_verify_cert
[+] Native SSL bypass Frida 17 installed
```

Cela signifie que les fonctions natives liées à la validation TLS ont été localisées et instrumentées.

![Hook natif SSL\_get\_verify\_result et X509\_verify\_cert](captures/1515.png)

---

## 17. Nettoyage de l’environnement

À la fin du lab, j’ai supprimé le proxy Android pour remettre l’émulateur dans un état normal.

Commande utilisée :

```powershell
& $ADB shell settings put global http_proxy :0
```

Puis j’ai vérifié la configuration :

```powershell
& $ADB shell settings get global http_proxy
```

Enfin, j’ai arrêté `frida-server` :

```powershell
& $ADB shell pkill frida-server
```

Cette étape est importante pour éviter de garder un proxy actif ou un processus Frida inutile après les tests.

![Nettoyage final du proxy et arrêt de frida-server](captures/1616.png)

---

## 18. Difficultés rencontrées

Pendant ce lab, j’ai rencontré plusieurs problèmes techniques.

### 18.1 Erreur du mode spawn

Le mode spawn avec `-f` n’a pas fonctionné :

```text
Failed to spawn: unable to locate android.os.Process.setArgV0() slot
```

Solution utilisée :

```powershell
& $ADB shell monkey -p tech.httptoolkit.pinning_demo -c android.intent.category.LAUNCHER 1
$PID_APP = (& $ADB shell pidof tech.httptoolkit.pinning_demo).Trim()
frida -U -p $PID_APP -l .\sslpin_bypass_universal.js
```

J’ai donc travaillé avec le mode attach par PID.

### 18.2 Changement du PID

À chaque redémarrage de l’application, le PID changeait.
Quand j’essayais d’utiliser un ancien PID, Frida affichait :

```text
Failed to attach: unable to find process with pid
```

La solution était de récupérer le PID à chaque nouveau lancement :

```powershell
$PID_APP = (& $ADB shell pidof tech.httptoolkit.pinning_demo).Trim()
```

### 18.3 Certains boutons ne passent pas tous en vert

Certains tests comme HTTP/3 ou certains tests OkHttp/CT peuvent rester violets ou échouer.
Cela ne bloque pas le lab, car plusieurs tests importants sont bien passés en vert.

### 18.4 Erreur dans le script natif

Le script natif a d’abord affiché :

```text
TypeError: not a function
```

Après correction de la syntaxe pour Frida 17.10.1, les hooks natifs ont fonctionné.

---

## 19. Résultats obtenus

| Élément testé                        | Résultat |
| ------------------------------------ | -------- |
| Python et pip                        | Réussi   |
| ADB                                  | Réussi   |
| Émulateur emulator-5554 détecté      | Réussi   |
| Frida 17.10.1                        | Réussi   |
| Application cible identifiée         | Réussi   |
| Proxy Android 10.0.2.2:8080          | Réussi   |
| Certificat burplab15.cer             | Installé |
| Burp reçoit du trafic HTTPS          | Réussi   |
| Injection sslpin_bypass_universal.js | Réussie  |
| Injection sslpin_okhttp_fix.js       | Testée   |
| CONFIG-PINNED REQUEST                | Vert     |
| CONTEXT-PINNED REQUEST               | Vert     |
| VOLLEY PINNED REQUEST                | Vert     |
| TRUSTKIT PINNED REQUEST              | Vert     |
| APPMATTUS + RAW TLS CT               | Vert     |
| Script natif                         | Réussi   |
| Nettoyage final                      | Réussi   |

---

## 20. Conclusion

Ce laboratoire m’a permis de comprendre concrètement comment fonctionne l’analyse dynamique d’une application Android utilisant HTTPS et SSL Pinning.

J’ai commencé par préparer l’environnement avec Python, ADB, Frida et Burp Suite. Ensuite, j’ai configuré l’émulateur Android pour utiliser Burp comme proxy, puis j’ai installé le certificat CA `burplab15.cer`.

L’application cible `SSL Pinning Demo` a été identifiée avec Frida sous le package :

```text
tech.httptoolkit.pinning_demo
```

Le mode spawn n’ayant pas fonctionné à cause d’une erreur Frida, j’ai utilisé une méthode alternative plus stable : lancement manuel de l’application, récupération du PID, puis attachement avec Frida.

Le script `sslpin_bypass_universal.js` a permis d’installer plusieurs hooks Java sur `SSLContext`, `Conscrypt TrustManagerImpl`, `OkHttp CertificatePinner` et `WebViewClient`. Après injection, plusieurs tests de l’application sont passés en vert, notamment `CONFIG-PINNED`, `CONTEXT-PINNED`, `VOLLEY PINNED`, `TRUSTKIT PINNED` et `APPMATTUS + RAW TLS CT`.

Le trafic HTTPS a été validé dans Burp Suite, avec des requêtes visibles vers des domaines de test comme `sha256.badssl.com` et `ecc384.badssl.com`.

Enfin, un script natif a été testé pour hooker `SSL_get_verify_result` et `X509_verify_cert`, ce qui complète la partie avancée du lab.

Ce travail montre que le SSL Pinning est une protection importante, mais qu’il peut être contourné dans un environnement contrôlé lorsque l’attaquant maîtrise l’appareil et peut injecter du code dynamiquement. Pour renforcer une application mobile, il est donc nécessaire de combiner le SSL Pinning avec d’autres mécanismes comme l’obfuscation, la détection d’instrumentation, l’anti-tampering et la protection contre les environnements compromis.

---

## 21. Livrables

Les livrables de ce lab sont :

```text
sslpin_bypass_universal.js
sslpin_okhttp_fix.js
sslpin_bypass_native.js
captures/
README.md
```

Les captures utilisées dans ce rapport sont :

| Capture           | Description                             |
| ----------------- | --------------------------------------- |
| captures/11.png   | Vérification de Python et pip           |
| captures/22.png   | Vérification ADB et émulateur           |
| captures/33.png   | Liste des applications avec Frida       |
| captures/44.png   | Configuration du proxy Android          |
| captures/55.png   | Vérification du proxy Android           |
| captures/66.png   | Installation certificat CA              |
| captures/77.png   | Certificat burplab15.cer dans Downloads |
| captures/88.png   | Test navigateur HTTPS                   |
| captures/99.png   | Trafic HTTPS visible dans Burp          |
| captures/1010.png | Identification de l’application cible   |
| captures/1111.png | Injection du script universal           |
| captures/1212.png | Injection du script OkHttp fix          |
| captures/1313.png | Tests verts dans SSL Pinning Demo       |
| captures/1414.png | Validation Burp avec trafic de test     |
| captures/1515.png | Hook natif SSL/X509                     |
| captures/1616.png | Nettoyage final                         |
