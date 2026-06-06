Java.perform(function () {
    console.log("[+] OkHttp SSL pinning bypass loaded");

    function log(msg) {
        console.log("[+] " + msg);
    }

    try {
        var CertificatePinner = Java.use("okhttp3.CertificatePinner");

        CertificatePinner.check.overloads.forEach(function (overload) {
            overload.implementation = function () {
                log("OkHttp CertificatePinner.check bypassed");
                return;
            };
        });

        try {
            CertificatePinner["check$okhttp"].overloads.forEach(function (overload) {
                overload.implementation = function () {
                    log("OkHttp CertificatePinner.check$okhttp bypassed");
                    return;
                };
            });
        } catch (e) {
            console.log("[*] check$okhttp not found");
        }

        console.log("[+] OkHttp CertificatePinner patched");
    } catch (e) {
        console.log("[-] OkHttp CertificatePinner error: " + e);
    }

    try {
        var OkHostnameVerifier = Java.use("okhttp3.internal.tls.OkHostnameVerifier");

        OkHostnameVerifier.verify.overloads.forEach(function (overload) {
            overload.implementation = function () {
                log("OkHttp hostname verification bypassed");
                return true;
            };
        });

        console.log("[+] OkHttp hostname verifier patched");
    } catch (e) {
        console.log("[*] OkHttp hostname verifier not found: " + e);
    }

    console.log("[+] OkHttp bypass installed");
});