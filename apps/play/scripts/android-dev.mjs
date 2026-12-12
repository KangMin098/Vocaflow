// apps/play/scripts/android-dev.mjs
// 개발용 한 번에: 정적 셸 빌드 → cap sync → 디버그 APK → 켜진 에뮬레이터/기기에 설치·실행.
// 필요한 환경변수: JAVA_HOME · ANDROID_HOME(예: D:\Android\Sdk) · PLAY_SUPABASE_URL · PLAY_SUPABASE_ANON_KEY(공개 키).
// PLAY_API_BASE 를 안 주면 에뮬레이터에서 PC 의 개발 서버(http://10.0.2.2:3000)를 부른다.
// 개발 서버는 PLAY_APP_ORIGINS=capacitor://localhost,https://localhost 로 켜야 앱 요청을 받는다.
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'

const root = join(import.meta.dirname, '..')
const win = process.platform === 'win32'
const need = ['JAVA_HOME', 'ANDROID_HOME'].filter(key => !process.env[key])
if (need.length) { console.error(`[android-dev] 환경변수가 없어요: ${need.join(', ')}`); process.exit(1) }

const env = { ...process.env, PLAY_API_BASE: process.env.PLAY_API_BASE ?? 'http://10.0.2.2:3000' }
const run = (cmd, args, cwd = root) => execFileSync(cmd, args, { cwd, env, stdio: 'inherit', shell: win })

run('pnpm', ['build'])
run('pnpm', ['exec', 'cap', 'sync', 'android'])
run(join(root, 'android', win ? 'gradlew.bat' : 'gradlew'), ['assembleDebug', '--console=plain'], join(root, 'android'))
const adb = join(process.env.ANDROID_HOME, 'platform-tools', win ? 'adb.exe' : 'adb')
run(adb, ['install', '-r', join(root, 'android/app/build/outputs/apk/debug/app-debug.apk')])
run(adb, ['shell', 'am', 'start', '-n', 'com.everyen.play/.MainActivity'])
