# Installing the native Phomu apps

**Status:** the instruction exists for every native platform of the programme.
The **walkthrough on a real device is NOT RUN** for the tracks of this
document — the environments that build here have no phone, no television, no
desktop host of the target system and no iOS device. The acceptance names
every one of them with its reason:
[`../acceptance/P1-P5-NATIVE-ACCEPTANCE.md`](../acceptance/P1-P5-NATIVE-ACCEPTANCE.md)
§ 5.
**Basis:** [`../cr/CR-0008-native-apps-for-android-desktop-and-apple.md`](../cr/CR-0008-native-apps-for-android-desktop-and-apple.md),
[`../adr/ADR-0011-smart-tv-tracks-and-package-formats.md`](../adr/ADR-0011-smart-tv-tracks-and-package-formats.md),
[`../adr/ADR-0007-apple-distribution-and-licensing-strategy.md`](../adr/ADR-0007-apple-distribution-and-licensing-strategy.md),
[`../guides/INSTALL-SMART-TV.md`](../guides/INSTALL-SMART-TV.md).

The television platforms have their own instruction:
[`./INSTALL-SMART-TV.md`](./INSTALL-SMART-TV.md). This document covers the
phone, the desktop and the Apple platforms.

---

## 1. What each platform gets, and where the package comes from

| Platform                 | Package                       | Where the package comes from                        | Signed with                                                   |
| ------------------------ | ----------------------------- | --------------------------------------------------- | ------------------------------------------------------------- |
| Android phone and tablet | `.apk` (`.aab` for the store) | the download area of the web app, or Google Play    | the release key of the Android platform                       |
| macOS                    | `.app`                        | the download area of the web app                    | a Developer ID certificate of Apple — **unsigned without it** |
| Linux                    | `.AppImage`                   | the download area of the web app                    | **unsigned** — an AppImage carries no signature               |
| Windows                  | `.msix`                       | the download area of the web app                    | a code-signing certificate — **unsigned without it**          |
| iOS and iPadOS           | `.ipa`                        | TestFlight (the first step) and later the App Store | Apple — the App Store signs the package                       |

Every package of the download area carries its SHA-256 checksum, its version
label and its source. The checksum is the first thing to verify after the
download:

```bash
shasum -a 256 phomu-android-0.1.0-alpha.1+0.9.0.phone.apk
# the sum has to match the one of the download entry
```

**The package format follows the operating system of the platform.** An `.apk`
of the television track installs on an Android phone and on an Android
television; it does not install on webOS, on Tizen, on macOS, on Linux or on
Windows, and no other format of Phomu installs on an Android device.

---

## 2. Android phone and tablet

### 2.1 What you need

- An Android device with Android 7.0 (API 24) or newer — the minimum of the
  build configuration
- The package `phomu-android-<version>.phone.apk` from the download area

### 2.2 The installation over ADB (the way that always works)

```bash
# 1. the device has to allow the debugging
#    Settings → About the phone → tap "Build number" seven times
#    Settings → Developer options → USB debugging
adb devices

# 2. the installation
adb install -r phomu-android-0.1.0-alpha.1+0.9.0.phone.apk

# 3. the verification: the package runs
adb shell monkey -p de.phomu -c android.intent.category.LAUNCHER 1
```

`-r` replaces an installed version of the same application. A version that
was signed with another key cannot replace an installed one — the
installation fails with `INSTALL_FAILED_UPDATE_INCOMPATIBLE`. That is the
reason the key of the Android platform stays the same for the phone and for
the television (`REL-119`).

### 2.3 The installation on the device itself

1. Open the download area of the web app in the browser of the phone.
2. Download the `.apk` — the browser of Android names it
   `phomu-android-….phone.apk`.
3. Open the file: the system asks whether the source of the download may
   install applications ("Allow from this source").
4. Confirm the installation with "Install".

### 2.4 The installation from Google Play

The store channel of the phone track is the application id `de.phomu` — a
different application id from the television track (`de.phomu.tv`,
`REL-110`), so that the two tracks can live side by side in the store and can
be updated independently. The `.aab` of the release is prepared for the Play
Console; the submission itself needs the Play account of the owner
([`../releases/PUBLISHING.md`](../releases/PUBLISHING.md) § 2).

### 2.5 The removal

```bash
adb uninstall de.phomu
```

Or: Settings → Apps → Phomu → Uninstall.

---

## 3. macOS

### 3.1 What you need

- A Mac with macOS 13 (Ventura) or newer
- The package `phomu-desktop-<version>.macos.app` from the download area

### 3.2 The installation

```bash
# 1. the package is a directory — a macOS application bundle
unzip phomu-desktop-0.1.0-alpha.1+0.9.0.macos.zip

# 2. it goes into the applications
mv "Phomu.app" /Applications/

# 3. the first start: the Gatekeeper asks, because the package is unsigned
open /Applications/Phomu.app
```

**The Gatekeeper and an unsigned package.** A package that carries no
signature from Apple is blocked on the first start: the system reports
"cannot be opened because the developer cannot be verified". Two ways past
it:

- right-click the application in the Finder → **Open** → confirm with
  **Open** — the exception applies to this package only;
- or in the terminal:

  ```bash
  xattr -d com.apple.quarantine /Applications/Phomu.app
  ```

The second way is the one that works in a script. It is **not** a workaround
of a defect: the package of this release is not signed and not notarised,
because the Developer ID certificate of the owner is not in this repository
([`../releases/PUBLISHING.md`](../releases/PUBLISHING.md) § 2). A signed and
notarised package needs no step at all — the system starts it.

### 3.3 The verification

```bash
codesign -dv --verbose=4 /Applications/Phomu.app
# a signed package names the authority "Developer ID Application: …"
spctl --assess --type execute /Applications/Phomu.app
# an unsigned package reports "rejected"
```

### 3.4 The removal

```bash
rm -rf /Applications/Phomu.app
```

---

## 4. Linux

### 4.1 What you need

- A Linux system with a graphical interface (X11 or Wayland)
- The package `phomu-desktop-<version>.linux.AppImage` from the download area

### 4.2 The installation

```bash
chmod +x phomu-desktop-0.1.0-alpha.1+0.9.0.linux.AppImage
./phomu-desktop-0.1.0-alpha.1+0.9.0.linux.AppImage
```

An AppImage needs no installation and no rights: it runs from wherever it
lies. To put it into the menu of the desktop:

```bash
mkdir -p ~/.local/share/applications
cp phomu-desktop-0.1.0-alpha.1+0.9.0.linux.AppImage ~/.local/share/phomu.AppImage
cat > ~/.local/share/applications/phomu.desktop <<'DESKTOP'
[Desktop Entry]
Type=Application
Name=Phomu
Exec=/home/USERNAME/.local/share/phomu.AppImage
Icon=phomu
Terminal=false
Categories=Game;
DESKTOP
```

### 4.3 The verification

```bash
./phomu-desktop-0.1.0-alpha.1+0.9.0.linux.AppImage --version
```

### 4.4 The removal

```bash
rm -f ~/.local/share/phomu.AppImage ~/.local/share/applications/phomu.desktop
```

---

## 5. Windows

### 5.1 What you need

- A Windows system, 64 bit, version 10 (1809) or newer
- The package `phomu-desktop-<version>.windows.msix` from the download area

### 5.2 The installation

```powershell
# 1. the package is installed with the installer of the system
Add-AppxPackage -Path .\phomu-desktop-0.1.0-alpha.1+0.9.0.windows.msix

# 2. the verification
Get-AppxPackage -Name *Phomu* | Select-Object Name, Version, Status
```

A double click on the `.msix` does the same — the installer of the system
opens. An **unsigned** package is refused by the system with the message that
the publisher of the package is not trusted; that is the expected behaviour
without the code-signing certificate of the owner
([`../releases/PUBLISHING.md`](../releases/PUBLISHING.md) § 2).

### 5.3 The removal

```powershell
Get-AppxPackage -Name *Phomu* | Remove-AppxPackage
```

---

## 6. iOS and iPadOS

### 6.1 What you need

- An iPhone or an iPad with iOS/iPadOS 16 or newer
- the app **TestFlight** from the App Store

### 6.2 The installation through TestFlight

The Apple track is distributed through the App Store, and **TestFlight is the
first step** — the decision of the owner on 2027-01-02 and the binding
decision of
[`../adr/ADR-0007-apple-distribution-and-licensing-strategy.md`](../adr/ADR-0007-apple-distribution-and-licensing-strategy.md).

1. Install **TestFlight** from the App Store.
2. Open the invitation link of the build — the owner sends it, the invitation
   expires after 90 days.
3. Accept the invitation: **Install** in TestFlight.
4. The first start of a build of TestFlight asks for the verification of the
   developer of the app — the menu of the app offers the installation of the
   profile.

### 6.3 The verification

```bash
# the build of the build — the identifier of the build
xcrun simctl listapps booted 2>/dev/null | grep -A 3 "de.phomu"
```

### 6.4 The removal

TestFlight → the app → **Delete**. The data of the game is in the app
itself — a deletion removes it.

### 6.5 What is still open for this platform

Two things, and both of them are the responsibility of the owner:

- **The consent of every copyright holder.** The App Store Exception may only
  be published when every copyright holder has consented to it
  ([`../../LICENSES/APP-STORE-EXCEPTION.md`](../../LICENSES/APP-STORE-EXCEPTION.md));
  the consent is a prerequisite of the first upload, not follow-up work.
- **The Apple Developer Program account.** It carries the upload.

---

## 7. The checks of the installation

| What is checked                         | How                                                               | What it proves                                      |
| --------------------------------------- | ----------------------------------------------------------------- | --------------------------------------------------- |
| The checksum of the package             | `shasum -a 256 <file>` (macOS, Linux) or `Get-FileHash` (Windows) | the file is the file of the release entry           |
| The signature of the `.apk`             | `apksigner verify --print-certs <file>`                           | the package carries the key of the Android platform |
| The signature of the macOS package      | `codesign -dv --verbose=4 <app>`                                  | whether the package is signed at all                |
| The installation of the Windows package | `Get-AppxPackage -Name *Phomu*`                                   | whether the system accepted the package             |
| The start of the application            | the window opens and the core journey runs                        | that the shell and the core work together           |

---

## 8. Related documents

| Document                                                                                                                       | Content                                                      |
| ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------ |
| [`./INSTALL-SMART-TV.md`](./INSTALL-SMART-TV.md)                                                                               | the installation of the television platforms                 |
| [`../releases/PUBLISHING.md`](../releases/PUBLISHING.md)                                                                       | where every package is published and what the owner provides |
| [`../releases/RELEASE-SMART-TV.md`](../releases/RELEASE-SMART-TV.md)                                                           | the runbook of the television tracks                         |
| [`../acceptance/P1-P5-NATIVE-ACCEPTANCE.md`](../acceptance/P1-P5-NATIVE-ACCEPTANCE.md)                                         | what is measured and what is not                             |
| [`../adr/ADR-0007-apple-distribution-and-licensing-strategy.md`](../adr/ADR-0007-apple-distribution-and-licensing-strategy.md) | the licence decision of the Apple track                      |
