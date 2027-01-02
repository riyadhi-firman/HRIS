package id.net.mmd.netkerja

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Build
import android.widget.RemoteViews

class NetKerjaWidgetProvider : AppWidgetProvider() {
    companion object {
        const val PREFS_NAME = "netkerja_widget_prefs"
        const val KEY_SHIFT = "shift_label"
        const val KEY_STATUS = "attendance_status"
        const val KEY_BADGE = "badge_label"
        const val KEY_TASKS = "tasks_count"
        const val KEY_TICKETS = "tickets_count"

        fun refreshAll(context: Context) {
            val manager = AppWidgetManager.getInstance(context)
            val component = ComponentName(context, NetKerjaWidgetProvider::class.java)
            val ids = manager.getAppWidgetIds(component)
            if (ids.isNotEmpty()) {
                for (id in ids) {
                    updateAppWidget(context, manager, id)
                }
            }
        }

        private fun updateAppWidget(
            context: Context,
            appWidgetManager: AppWidgetManager,
            appWidgetId: Int
        ) {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val shift = prefs.getString(KEY_SHIFT, "Shift Reguler (08:00–17:00)") ?: "Shift Reguler"
            val status = prefs.getString(KEY_STATUS, "Ketuk untuk Absen GPS & Selfie") ?: "Ketuk untuk membuka"
            val badge = prefs.getString(KEY_BADGE, "Siap") ?: "Siap"
            val tasks = prefs.getInt(KEY_TASKS, 0)
            val tickets = prefs.getInt(KEY_TICKETS, 0)

            val views = RemoteViews(context.packageName, R.layout.netkerja_widget).apply {
                setTextViewText(R.id.widget_shift, shift)
                setTextViewText(R.id.widget_status, status)
                setTextViewText(R.id.widget_badge, badge)
                setTextViewText(R.id.widget_tasks, "Tugas Aktif: $tasks")
                setTextViewText(R.id.widget_tickets, "Tiket: $tickets")

                val intent = Intent(context, MainActivity::class.java).apply {
                    flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
                }
                val flags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                } else {
                    PendingIntent.FLAG_UPDATE_CURRENT
                }
                val pendingIntent = PendingIntent.getActivity(context, 0, intent, flags)
                setOnClickPendingIntent(R.id.widget_root, pendingIntent)
            }
            appWidgetManager.updateAppWidget(appWidgetId, views)
        }
    }

    override fun onUpdate(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetIds: IntArray
    ) {
        for (appWidgetId in appWidgetIds) {
            updateAppWidget(context, appWidgetManager, appWidgetId)
        }
    }
}
