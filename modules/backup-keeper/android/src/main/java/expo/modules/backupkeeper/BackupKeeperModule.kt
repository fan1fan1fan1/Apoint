package expo.modules.backupkeeper

import android.content.ContentUris
import android.content.ContentValues
import android.content.Context
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import java.io.File
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * 把备份文件写到公共「下载/Apoint」目录。
 *
 * App 私有目录（AsyncStorage）在卸载时会被系统一起删掉，公共下载目录不会。
 * Android 10 及以上通过 MediaStore 写入，完全不需要申请存储权限；
 * Android 9 及以下直接写文件（App 已声明 WRITE_EXTERNAL_STORAGE）。
 */
class BackupKeeperModule : Module() {
  private val dirName = "Apoint"
  private val relPath = "${Environment.DIRECTORY_DOWNLOADS}/$dirName/"

  override fun definition() = ModuleDefinition {
    Name("BackupKeeper")

    AsyncFunction("save") { name: String, content: String ->
      save(name, content)
    }

    AsyncFunction("load") { name: String ->
      load(name)
    }
  }

  private fun save(name: String, content: String): Boolean {
    val context = appContext.reactContext ?: return false
    return try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        val resolver = context.contentResolver
        val existing = findUri(context, name)
        if (existing != null) {
          resolver.openOutputStream(existing, "wt")?.use { it.write(content.toByteArray()) }
        } else {
          val collection = MediaStore.Downloads.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
          val values = ContentValues().apply {
            put(MediaStore.MediaColumns.DISPLAY_NAME, name)
            put(MediaStore.MediaColumns.MIME_TYPE, "application/json")
            put(MediaStore.MediaColumns.RELATIVE_PATH, relPath)
            put(MediaStore.MediaColumns.IS_PENDING, 1)
          }
          val uri = resolver.insert(collection, values) ?: return false
          resolver.openOutputStream(uri)?.use { it.write(content.toByteArray()) }
          val done = ContentValues().apply { put(MediaStore.MediaColumns.IS_PENDING, 0) }
          resolver.update(uri, done, null, null)
        }
        true
      } else {
        val dir = File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), dirName)
        if (!dir.exists()) dir.mkdirs()
        File(dir, name).writeText(content)
        true
      }
    } catch (e: Throwable) {
      false
    }
  }

  private fun load(name: String): String? {
    val context = appContext.reactContext ?: return null
    return try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        val uri = findUri(context, name) ?: return null
        context.contentResolver.openInputStream(uri)?.bufferedReader()?.use { it.readText() }
      } else {
        val file = File(
          File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), dirName),
          name
        )
        if (file.exists()) file.readText() else null
      }
    } catch (e: Throwable) {
      null
    }
  }

  private fun findUri(context: Context, name: String): Uri? {
    val collection = MediaStore.Downloads.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
    val projection = arrayOf(MediaStore.MediaColumns._ID)
    val selection = "${MediaStore.MediaColumns.DISPLAY_NAME}=? AND ${MediaStore.MediaColumns.RELATIVE_PATH}=?"
    context.contentResolver.query(collection, projection, selection, arrayOf(name, relPath), null)?.use { cursor ->
      if (cursor.moveToFirst()) {
        return ContentUris.withAppendedId(collection, cursor.getLong(0))
      }
    }
    return null
  }
}
