# Installing Phomu on a Smart TV

**Status:** Planned — no television package exists yet (measured: `ls apps` →
`android`; no `.apk`, no `.ipk` and no `.tpk` of Phomu has been built). This
document is the binding instruction for the day the first package is published.
**Scope:** Android TV, Google TV, Fire TV, LG webOS, Samsung Tizen.
**Owner:** Documentation Lead (`ROLE-08`), with ROLE-07 (Security & Privacy
Manager) for § 6.
**Basis:** [`../releases/RELEASE-SMART-TV.md`](../releases/RELEASE-SMART-TV.md),
[`../releases/RELEASE-PLAN.md`](../releases/RELEASE-PLAN.md) § 7.8,
[`../cr/CR-0006-smart-tv-shells-and-downloadable-packages.md`](../cr/CR-0006-smart-tv-shells-and-downloadable-packages.md).

---

## 0. Which file do I need?

The package format follows the operating system of the television. **webOS and
Tizen are not Android and accept no APK.**

| Your television                                                  | The file you need                                                | The section of this guide                    |
| ---------------------------------------------------------------- | ---------------------------------------------------------------- | -------------------------------------------- |
| Android TV, Google TV, Fire TV                                   | `phomu-tv-<version>.apk` — the flavour `tv` of the Android shell | [§ 2](#2-android-tv--google-tv--fire-tv-apk) |
| LG Smart TV with webOS 6.0 or newer (2021 models and newer)      | `phomu-webos.ipk` — the package of the shell `apps/tenfoot`      | [§ 3](#3-lg-webos-ipk)                       |
| Samsung Smart TV with Tizen 5.0 or newer (2018 models and newer) | `phomu-tizen.wgt` — the web application of `apps/tenfoot`        | [§ 4](#4-samsung-tizen-tpk--wgt)             |

The file names carry the version of the release; the download entry of the
release names every file, its checksum and its size.

The packages of the two web platforms are built **without** the signing tools
of the vendors — the webOS SDK and the Tizen Studio are not installed on the
runner of the project. They are published unsigned, and the release notes say
so. The package of the Android-based televisions is signed with the release
key.

If you are not sure which operating system your television runs, look at the
model name and the year of purchase: the minimum generations are in
[§ 7](#7-the-televisions-and-their-minimum-generation).

---

## 1. Before you start

You need:

1. **The package** from the download area of the project, plus **its SHA-256
   checksum** — both are on the same download entry.
2. **A checksum tool** on the computer: every current operating system has one
   (`shasum -a 256` on macOS and Linux, `certutil -hashfile` on Windows).
3. **The TV and the remote control.** For the two non-Android platforms you
   additionally need a computer **in the same network** as the television.

### 1.1 Verify the download before you install anything

```bash
# macOS and Linux
shasum -a 256 phomu-tv-0.1.0-alpha.1+0.9.0.tv.apk
# Windows
certutil -hashfile phomu-tv-0.1.0-alpha.1+0.9.0.tv.apk SHA256
```

The output must be **identical** to the checksum on the download entry. If it
is not, the file is incomplete or was manipulated — delete it and download it
again. **Do not install a file whose checksum does not match.** A package that
is unsigned or that was signed with a foreign key is refused by the television
(`REL-119`, `REL-120`).

---

## 2. Android TV / Google TV / Fire TV (`.apk`)

There are two ways. The way with a computer is the more reliable one; the way
without a computer depends on what the browser of the television allows.

### 2.1 With a computer and ADB — the recommended way

**Step 1 — switch the television to developer mode.**

| Platform                                      | Path                                                                            |
| --------------------------------------------- | ------------------------------------------------------------------------------- |
| Fire TV                                       | **Settings → My Fire TV → Developer Options → ADB debugging → ON**              |
| Android TV / Google TV (Android 11 and older) | **Settings → Device Preferences → Developer options → USB debugging → ON**      |
| Android TV / Google TV (Android 12 and newer) | **Settings → Device Preferences → Developer options → Wireless debugging → ON** |

On Fire OS 6 and newer the permission **"Install unknown apps"** is granted per
application, not globally; the browser or the file manager that opens the
package needs this permission.

**Step 2 — find the IP address of the television.** It is shown in
**Settings → Network → (your network) → IP address**. The Fire TV additionally
shows it under **Settings → My Fire TV → Network**.

**Step 3 — connect and install** (the `adb` tool is part of the Android
platform tools):

```bash
# Fire TV and the Android-based televisions with ADB over the network
adb connect 192.168.1.42:5555
adb install -r phomu-tv-1.4.0+0.9.0.tv.apk
```

For the wireless debugging of Android 12 and newer, the television shows a
pairing code; pair first and then connect:

```bash
adb pair 192.168.1.42:37000     # the port and the code are shown on the television
adb connect 192.168.1.42:37000
adb install -r phomu-tv-1.4.0+0.9.0.tv.apk
```

The output `Success` means the installation is complete. The application
appears in the application list of the television.

Sources: Amazon, _Connect to Fire TV through ADB_ —
<https://developer.amazon.com/docs/fire-tv/connecting-adb-to-device>;
Android Developers, _Enable adb over network_ —
<https://developer.android.com/tools/adb#enabling-adb-over-network>.

### 2.2 Without a computer — over the browser of the television

1. Open the browser of the television and download the `.apk` from the download
   area.
2. Open the download with the file manager of the television, or let the
   browser open the file.
3. The television asks which application may install the file — choose the
   browser or the file manager and allow **"Install unknown apps"**.
4. Confirm the installation in the package installer of the platform.

This path depends on the firmware: on Fire OS 6 and newer the permission is
per application, on older firmwares the television asks for
**"Unknown sources"** in the settings. If the browser of the television does
not offer the installation, use the way with ADB.

### 2.3 Update, remove, troubleshoot

| Situation                                   | What to do                                                                                                                                              |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A new version is published                  | Install the new `.apk` over the old one — `adb install -r …`. The signature must be the **same** as the installed one.                                  |
| `INSTALL_FAILED_UPDATE_INCOMPATIBLE`        | The new package was signed with a different key. Uninstall the old one first (`adb uninstall <application id>`); **this deletes the local game state.** |
| `INSTALL_FAILED_VERIFICATION_FAILURE`       | The package is not signed, or the checksum does not match. Do not install it — download it again.                                                       |
| The application does not appear in the list | The leanback launcher intent is missing or the application was installed for the wrong form factor — check with `adb shell pm list packages`.           |
| Removal                                     | **Settings → Apps → Phomu → Uninstall**, or `adb uninstall <application id>`.                                                                           |

---

## 3. LG webOS (`.ipk`)

webOS accepts no APK; the package is an `.ipk`. The installation runs over the
**developer mode** of the television.

### 3.1 Switch the television to developer mode

1. Install the **"Developer Mode"** application from the **LG Apps** store of
   the television (search for "Developer Mode").
2. Start the application from the launcher of the television and sign in with
   your **LG account** (an account of the LG Developer site).
3. Press **"Dev Mode Status"** to switch the developer mode on. **The
   television restarts.**

The developer mode is **time-limited**. The remaining session time is shown in
the application; the button **"EXTEND"** extends it while the television is
connected to a network. If the session time runs out, or if the television is
restarted ten times without a network, the developer mode is switched off and
the applications that were installed with it are removed.

Source: LG, _App Testing with Developer Mode App_ —
<https://webostv.developer.lge.com/develop/getting-started/developer-mode-app>.

### 3.2 Connect the television to the computer

The webOS CLI (the `ares-*` tools) connects to the television over the network:

```bash
ares-setup-device          # "add" → name, IP address, port 9922, ssh user "prisoner"
ares-novacom --device tv2 --getkey
```

The command asks for the **passphrase** of six characters; it is shown in the
lower left corner of the "Developer Mode" application on the television, and
the input is case-sensitive.

The connection is confirmed with:

```bash
ares-device --system-info --device tv2
```

### 3.3 Install and start

```bash
ares-install --device tv2 phomu-tv-1.4.0+0.9.0.webos.ipk
ares-launch --device tv2 <application id>
```

After the installation, the application appears in the launcher of the
television.

### 3.4 Update, remove, troubleshoot

| Situation                                  | What to do                                                                                                                                                                                           |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A new version is published                 | Install the new `.ipk` over the old one with `ares-install`. The signature must be the same as the installed one.                                                                                    |
| Removal                                    | `ares-remove --device tv2 <application id>`.                                                                                                                                                         |
| `ares-install` cannot reach the television | The television and the computer are not in the same network, the developer mode has expired, or the passphrase was entered incorrectly — check the "Dev Mode Status" and the remaining session time. |
| The signature is refused                   | The package was signed with a different key than the installed one — remove the old application first, then install.                                                                                 |
| The application disappears                 | The developer mode has expired or the television was restarted ten times without a network — switch the developer mode on again and install again.                                                   |

Sources: LG, _CLI Developer Guide_ —
<https://webostv.developer.lge.com/develop/tools/webos-tv-cli-dev-guide>;
LG, _webOS Studio Developer Guide_ —
<https://webostv.developer.lge.com/develop/tools/webos-studio-dev-guide>.

---

## 4. Samsung Tizen (`.tpk` / `.wgt`)

Tizen accepts no APK. A Samsung television accepts **web applications** — the
web application is the `.wgt`; the package that the Tizen Studio builds and
signs is the `.tpk` that contains it.

### 4.1 Switch the television to developer mode

1. Open the **Smart Hub** on the television.
2. Select the **"Apps"** panel (on newer interfaces: **"App Settings"**).
3. With this panel open, enter **12345** with the remote control or with the
   on-screen number keypad.
4. In the dialog that appears, switch **"Developer mode"** to **On**.
5. Enter the **IP address of the computer** that is to install the package,
   and confirm with **OK**.
6. **Restart the television.** When you open the "Apps" panel again, the
   developer mode is marked at the top of the screen.

Source: Samsung Developer, _TV Device_ —
<https://developer.samsung.com/smarttv/develop/getting-started/using-sdk/tv-device.html>.

### 4.2 Connect and install with the Tizen Studio

```bash
# The Tizen Studio tools
sdb connect 192.168.1.42
sdb install phomu-tv-1.4.0+0.9.0.tizen.tpk
```

In the Tizen Studio the same installation happens over **Tools → Device
Manager → Remote Device Manager**; the television is added with its name, IP
address and port number, and the connection is switched on.

The signature of the package must match the certificate profile of the Tizen
account — an installation with a foreign certificate is refused, and the
error message of the tool names the certificates as the usual cause.

### 4.3 Update, remove, troubleshoot

| Situation                                          | What to do                                                                                            |
| -------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| A new version is published                         | Install the new package; the previous version is uninstalled automatically by the platform.           |
| Removal                                            | Uninstall the application in the **"Apps"** panel of the television.                                  |
| `1010 : App install fail`                          | The signing certificates do not match — check the certificate profile and the signing of the package. |
| `1009 : App uninstall fail`                        | A device-side problem — uninstall the application in the "Apps" panel of the television.              |
| "You are not an authorized user!"                  | The firmware or the SDK is too old — update the firmware of the television and the SDK.               |
| The dialog with the developer mode does not appear | The code **12345** has to be entered while the **"Apps"** panel is open, not in the normal settings.  |

**Note on the installation over USB.** The vendor has withdrawn the
installation of applications over USB for security reasons; the path over the
network with the Tizen Studio is the supported one.

Sources: Samsung Developer, _TV Device_ —
<https://developer.samsung.com/smarttv/develop/getting-started/using-sdk/tv-device.html>;
Samsung Developer, _Application Testing Q&A_ —
<https://developer.samsung.com/smarttv/develop/faq/application-testing.html>.

---

## 5. If the installation fails

| Symptom                                                      | The usual cause                                                      | The remedy                                                   |
| ------------------------------------------------------------ | -------------------------------------------------------------------- | ------------------------------------------------------------ |
| The television does not offer an installation                | The unknown-sources permission is missing                            | grant it to the application that opens the file (§ 2.2)      |
| The installation stops with a signature error                | The package is unsigned or signed with a foreign key                 | do not install it; download it again and verify the checksum |
| The installation stops with a checksum error                 | The download is incomplete                                           | download it again and verify the checksum (§ 1.1)            |
| The application starts and stops immediately                 | The version of the platform is too old                               | check the minimum generation (§ 7)                           |
| The application is not in the launcher                       | The leanback launcher intent is missing (Android-based televisions)  | install the TV package, not the phone package                |
| The installation over the network cannot find the television | Developer mode expired, or the two devices are in different networks | extend the developer mode and check the network              |

---

## 6. Security notes

1. **Only install from the download area of the project** and verify the
   checksum before the installation. A package with a matching checksum and a
   valid signature is the only accepted origin (`REL-119`, `REL-120`).
2. **Switch the developer mode off again** after the installation on webOS and
   on Tizen. In the developer mode the television accepts packages from the
   network — that is exactly what you do not want on a television in a hotel
   or in a living room.
3. **No account is required.** Phomu asks for no login, collects no data and
   shows no advertising (`CORE-002`).
4. **The source** of the version you installed is on the same download entry
   (`CORE-002a`).

---

## 7. The televisions and their minimum generation

| Platform                       | Minimum generation                                                  | Model years                               | The reason                                                        |
| ------------------------------ | ------------------------------------------------------------------- | ----------------------------------------- | ----------------------------------------------------------------- |
| Android TV, Google TV, Fire TV | the generation with the leanback feature and a current store policy | 2017 and newer, depending on the platform | the shell is an Android application with the leanback feature     |
| LG webOS                       | **webOS 6.0**                                                       | 2021 and newer                            | the webOS browser supports WebAssembly, which the bridge needs    |
| Samsung Tizen                  | **Tizen 5.0**                                                       | 2018 and newer                            | the Tizen web engine supports WebAssembly, which the bridge needs |

The exact model list is verified on a real device at every release and is
recorded in the release record (`REL-121`). Where a model is not listed here,
the download entry of the package names the generation it was proven on.

---

## 8. Related documents

| Document                                                                                                                   | Content                                                    |
| -------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| [`../releases/RELEASE-SMART-TV.md`](../releases/RELEASE-SMART-TV.md)                                                       | the build, the signing and the publication of the packages |
| [`../releases/RELEASE-PLAN.md`](../releases/RELEASE-PLAN.md) § 7.8                                                         | the download area and its rules                            |
| [`../design/PLATFORM-ARCHITECTURE.md`](../design/PLATFORM-ARCHITECTURE.md) § 7.4                                           | the three television platforms and their package formats   |
| [`../cr/CR-0006-smart-tv-shells-and-downloadable-packages.md`](../cr/CR-0006-smart-tv-shells-and-downloadable-packages.md) | the change request, the decisions and the risks            |
