VSCODE INSTALL PROCESS: JUST COPY AND PASTE ALL COMMANDS AT ONCE INTO THE TERMINAL FOLDER WHERE IT'S RUN IT'LL RUN ONE AT A TIME
FIRST DOWNLOAD THE ZIP FILE AND RUN THESE COMMANDS:

npm install
npm install @capacitor/core @capacitor/cli
npx cap init
 - EldAid
 - com.khajanpratyush.eldaid

npm install @capacitor/android
npm install @capacitor/ios

npx cap add android
npx cap add ios

npm run build

npx cap sync
npx cap sync ios
npx cap sync android 

Build APK File: npx cap open android, go to Android Studio and generate APK
Run through USB: npx cap run android
