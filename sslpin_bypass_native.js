console.log("[+] Native SSL bypass Frida 17 loaded");

function findExportFrida17(moduleName, symbolName) {
    try {
        var module = Process.getModuleByName(moduleName);
        var addr = module.findExportByName(symbolName);

        if (addr !== null) {
            console.log("[+] Found " + symbolName + " in " + moduleName + " at " + addr);
            return addr;
        }
    } catch (e) {
        console.log("[*] " + symbolName + " not found in " + moduleName);
    }

    return null;
}

function hookSslGetVerifyResult() {
    var libs = [
        "libssl.so",
        "libcrypto.so",
        "libboringssl.so"
    ];

    var addr = null;

    for (var i = 0; i < libs.length; i++) {
        addr = findExportFrida17(libs[i], "SSL_get_verify_result");
        if (addr !== null) {
            break;
        }
    }

    if (addr === null) {
        console.log("[*] SSL_get_verify_result not found. Native hook skipped.");
        return;
    }

    Interceptor.attach(addr, {
        onLeave: function (retval) {
            console.log("[+] SSL_get_verify_result -> X509_V_OK");
            retval.replace(ptr(0));
        }
    });

    console.log("[+] Hook installed on SSL_get_verify_result");
}

function hookX509VerifyCert() {
    var libs = [
        "libcrypto.so",
        "libssl.so",
        "libboringssl.so"
    ];

    var addr = null;

    for (var i = 0; i < libs.length; i++) {
        addr = findExportFrida17(libs[i], "X509_verify_cert");
        if (addr !== null) {
            break;
        }
    }

    if (addr === null) {
        console.log("[*] X509_verify_cert not found. Native hook skipped.");
        return;
    }

    Interceptor.attach(addr, {
        onLeave: function (retval) {
            console.log("[+] X509_verify_cert -> success");
            retval.replace(ptr(1));
        }
    });

    console.log("[+] Hook installed on X509_verify_cert");
}

hookSslGetVerifyResult();
hookX509VerifyCert();

console.log("[+] Native SSL bypass Frida 17 installed");