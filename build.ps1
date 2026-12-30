$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
function Run-Tool($tool){ & $tool @args
 if($LASTEXITCODE -ne 0){ throw "$tool failed" } }
$b='sdk/android-15'
$j='sdk/android-35/android.jar'
if(Test-Path out/classes){ Remove-Item -Recurse -Force out/classes }
New-Item -Force -Type Directory out,out/classes | Out-Null
Run-Tool "$b/aapt2.exe" compile --dir res -o out/res.zip
Run-Tool "$b/aapt2.exe" link -I $j --manifest AndroidManifest.xml -A assets -o out/base.apk out/res.zip
Run-Tool javac -encoding UTF-8 --release 8 -cp $j -d out/classes (Get-ChildItem src/*.java).FullName
Run-Tool jar cf out/code.jar -C out/classes .
Run-Tool java -cp "$b/lib/d8.jar" com.android.tools.r8.D8 --min-api 26 --lib $j --output out out/code.jar
Push-Location out
try { Run-Tool "../$b/aapt.exe" add base.apk classes.dex } finally { Pop-Location }
Run-Tool "$b/zipalign.exe" -f -p 4 out/base.apk out/aligned.apk
if(!(Test-Path local.jks)){Run-Tool keytool -genkeypair -keystore local.jks -alias muyu -storepass localdev -keypass localdev -keyalg RSA -validity 10000 -dname CN=Muyu}
Run-Tool java -jar "$b/lib/apksigner.jar" sign --ks local.jks --ks-pass pass:localdev --out Pingguo.apk out/aligned.apk
Run-Tool java -jar "$b/lib/apksigner.jar" verify Pingguo.apk

