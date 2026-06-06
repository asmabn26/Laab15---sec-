Java.perform(function () {
    console.log("[+] Script SSL Pinning Bypass chargé");

    var ArrayList = Java.use("java.util.ArrayList");

    function log(msg) {
        console.log("[+] SSL bypass: " + msg);
    }

    // 1. Hook SSLContext.init
    try {
        var SSLContext = Java.use("javax.net.ssl.SSLContext");

        SSLContext.init.overload(
            "[Ljavax.net.ssl.KeyManager;",
            "[Ljavax.net.ssl.TrustManager;",
            "java.security.SecureRandom"
        ).implementation = function (km, tm, sr) {
            log("SSLContext.init intercepté");

            var X509TrustManager = Java.use("javax.net.ssl.X509TrustManager");

            var TrustManager = Java.registerClass({
                name: "com.lab15.CustomTrustManager",
                implements: [X509TrustManager],
                methods: {
                    checkClientTrusted: function (chain, authType) {},
                    checkServerTrusted: function (chain, authType) {},
                    getAcceptedIssuers: function () {
                        return Java.array("java.security.cert.X509Certificate", []);
                    }
                }
            });

            var TrustManagers = Java.array("javax.net.ssl.TrustManager", [
                TrustManager.$new()
            ]);

            return this.init(km, TrustManagers, sr);
        };

        log("SSLContext.init patché");
    } catch (e) {
        console.log("[-] Erreur SSLContext.init: " + e);
    }

    // 2. Hook Conscrypt TrustManagerImpl
    var conscryptClasses = [
        "com.android.org.conscrypt.TrustManagerImpl",
        "org.conscrypt.TrustManagerImpl"
    ];

    conscryptClasses.forEach(function (className) {
        try {
            var TrustManagerImpl = Java.use(className);

            if (TrustManagerImpl.verifyChain) {
                TrustManagerImpl.verifyChain.implementation = function () {
                    log(className + ".verifyChain bypassé");
                    return arguments[0];
                };
            }

            if (TrustManagerImpl.checkTrustedRecursive) {
                TrustManagerImpl.checkTrustedRecursive.implementation = function () {
                    log(className + ".checkTrustedRecursive bypassé");
                    return ArrayList.$new();
                };
            }

            log(className + " patché");
        } catch (e) {}
    });

    // 3. Hook OkHttp CertificatePinner
    try {
        var CertificatePinner = Java.use("okhttp3.CertificatePinner");

        CertificatePinner.check.overloads.forEach(function (overload) {
            overload.implementation = function () {
                log("OkHttp CertificatePinner.check ignoré");
                return;
            };
        });

        log("OkHttp CertificatePinner patché");
    } catch (e) {
        console.log("[*] OkHttp CertificatePinner non trouvé");
    }

    // 4. Hook WebView SSL errors
    try {
        var WebViewClient = Java.use("android.webkit.WebViewClient");

        WebViewClient.onReceivedSslError.implementation = function (view, handler, error) {
            log("WebView SSL error ignorée");
            handler.proceed();
        };

        log("WebViewClient patché");
    } catch (e) {
        console.log("[*] WebViewClient non patché");
    }

    console.log("[+] Universal SSL pinning bypass installé");
});