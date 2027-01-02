package id.net.mmd.netkerja

import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.content.FileProvider
import io.flutter.embedding.android.FlutterFragmentActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel
import java.io.File

class MainActivity : FlutterFragmentActivity() {
    companion object {
        private const val UPDATER_CHANNEL = "id.net.mmd.netkerja/updater"
        private const val WIDGET_CHANNEL = "id.net.mmd.netkerja/widget"
    }

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, WIDGET_CHANNEL)
            .setMethodCallHandler { call, result ->
                when (call.method) {
                    "updateWidget" -> {
                        try {
                            val prefs = getSharedPreferences(NetKerjaWidgetProvider.PREFS_NAME, MODE_PRIVATE)
                            prefs.edit()
                                .putString(NetKerjaWidgetProvider.KEY_SHIFT, call.argument<String>("shift") ?: "Shift Reguler")
                                .putString(NetKerjaWidgetProvider.KEY_STATUS, call.argument<String>("status") ?: "Ketuk untuk Absen GPS & Selfie")
                                .putString(NetKerjaWidgetProvider.KEY_BADGE, call.argument<String>("badge") ?: "Siap")
                                .putInt(NetKerjaWidgetProvider.KEY_TASKS, call.argument<Int>("tasks") ?: 0)
                                .putInt(NetKerjaWidgetProvider.KEY_TICKETS, call.argument<Int>("tickets") ?: 0)
                                .apply()
                            NetKerjaWidgetProvider.refreshAll(this)
                            result.success(true)
                        } catch (e: Exception) {
                            result.error("WIDGET_ERROR", e.message, null)
                        }
                    }

                    else -> result.notImplemented()
                }
            }
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, UPDATER_CHANNEL)
            .setMethodCallHandler { call, result ->
                when (call.method) {
                    "getVersionInfo" -> {
                        try {
                            val pkgInfo = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                                packageManager.getPackageInfo(packageName, PackageManager.PackageInfoFlags.of(0))
                            } else {
                                @Suppress("DEPRECATION")
                                packageManager.getPackageInfo(packageName, 0)
                            }
                            val versionCode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                                pkgInfo.longVersionCode
                            } else {
                                @Suppress("DEPRECATION")
                                pkgInfo.versionCode.toLong()
                            }
                            result.success(
                                mapOf(
                                    "versionCode" to versionCode,
                                    "versionName" to (pkgInfo.versionName ?: "1.0.0")
                                )
                            )
                        } catch (e: Exception) {
                            result.error("VERSION_ERROR", e.message, null)
                        }
                    }

                    "canInstallPackages" -> {
                        result.success(packageManager.canRequestPackageInstalls())
                    }

                    "openInstallPermissionSettings" -> {
                        try {
                            val intent = Intent(
                                Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                                Uri.parse("package:$packageName")
                            ).apply {
                                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                            }
                            startActivity(intent)
                            result.success(true)
                        } catch (e: Exception) {
                            result.error("SETTINGS_ERROR", e.message, null)
                        }
                    }

                    "installApk" -> {
                        val filePath = call.argument<String>("filePath")
                        if (filePath.isNullOrBlank()) {
                            result.error("INVALID_PATH", "Path APK kosong.", null)
                            return@setMethodCallHandler
                        }
                        val apkFile = File(filePath).canonicalFile
                        val allowedCache = File(cacheDir, "updates").canonicalPath
                        val allowedFiles = File(filesDir, "updates").canonicalPath
                        if (!apkFile.exists() || !apkFile.isFile) {
                            result.error("FILE_NOT_FOUND", "File APK tidak ditemukan.", null)
                            return@setMethodCallHandler
                        }
                        if (
                            !apkFile.path.startsWith(allowedCache + File.separator) &&
                            !apkFile.path.startsWith(allowedFiles + File.separator)
                        ) {
                            result.error("FORBIDDEN_PATH", "Lokasi file APK tidak diizinkan.", null)
                            return@setMethodCallHandler
                        }
                        if (!packageManager.canRequestPackageInstalls()) {
                            val settingsIntent = Intent(
                                Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                                Uri.parse("package:$packageName")
                            ).apply {
                                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                            }
                            startActivity(settingsIntent)
                            result.success("permission_required")
                            return@setMethodCallHandler
                        }
                        try {
                            val apkUri = FileProvider.getUriForFile(
                                this,
                                "$packageName.fileprovider",
                                apkFile
                            )
                            val installIntent = Intent(Intent.ACTION_VIEW).apply {
                                setDataAndType(apkUri, "application/vnd.android.package-archive")
                                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                            }
                            startActivity(installIntent)
                            result.success("started")
                        } catch (e: Exception) {
                            result.error("INSTALL_ERROR", e.message, null)
                        }
                    }

                    else -> result.notImplemented()
                }
            }
    }
}
