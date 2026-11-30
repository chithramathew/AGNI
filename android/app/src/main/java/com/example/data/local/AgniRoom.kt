package com.example.data.local

import android.content.Context
import androidx.room.Dao
import androidx.room.Database
import androidx.room.Entity
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.PrimaryKey
import androidx.room.Query
import androidx.room.Room
import androidx.room.RoomDatabase
import kotlinx.coroutines.flow.Flow

@Entity(tableName = "agni_documents", primaryKeys = ["collection", "docId"])
data class AgniDocumentEntity(
    val collection: String,
    val docId: String,
    val json: String,
    val updatedAt: Long
)

@Entity(tableName = "agni_outbox")
data class OutboxOpEntity(
    @PrimaryKey val id: String,
    val col: String,
    val docId: String,
    val op: String,
    val queuedAt: Long,
    val syncedAt: Long?,
    val status: String,
    val tries: Int,
    val meta: String
)

@Entity(tableName = "agni_prefs")
data class AppPrefEntity(
    @PrimaryKey val key: String,
    val value: String
)

@Dao
interface AgniDao {
    @Query("SELECT * FROM agni_documents")
    fun observeAllDocuments(): Flow<List<AgniDocumentEntity>>

    @Query("SELECT * FROM agni_documents")
    suspend fun getAllDocumentsOnce(): List<AgniDocumentEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertDocument(doc: AgniDocumentEntity)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertDocuments(docs: List<AgniDocumentEntity>)

    @Query("DELETE FROM agni_documents WHERE collection = :collection AND docId = :docId")
    suspend fun deleteDocument(collection: String, docId: String)

    @Query("DELETE FROM agni_documents")
    suspend fun clearAllDocuments()

    @Query("SELECT * FROM agni_outbox ORDER BY queuedAt ASC")
    fun observeOutbox(): Flow<List<OutboxOpEntity>>

    @Query("SELECT * FROM agni_outbox ORDER BY queuedAt ASC")
    suspend fun getOutboxOnce(): List<OutboxOpEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertOutboxOp(op: OutboxOpEntity)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertOutboxOps(ops: List<OutboxOpEntity>)

    @Query("DELETE FROM agni_outbox WHERE id IN (:ids)")
    suspend fun deleteOutboxOps(ids: List<String>)

    @Query("DELETE FROM agni_outbox")
    suspend fun clearOutbox()

    @Query("SELECT value FROM agni_prefs WHERE `key` = :key LIMIT 1")
    suspend fun getPref(key: String): String?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun setPref(pref: AppPrefEntity)

    @Query("DELETE FROM agni_prefs WHERE `key` = :key")
    suspend fun deletePref(key: String)
}

@Database(
    entities = [AgniDocumentEntity::class, OutboxOpEntity::class, AppPrefEntity::class],
    version = 1,
    exportSchema = false
)
abstract class AgniDatabase : RoomDatabase() {
    abstract fun agniDao(): AgniDao

    companion object {
        @Volatile
        private var INSTANCE: AgniDatabase? = null

        fun getInstance(context: Context): AgniDatabase {
            return INSTANCE ?: synchronized(this) {
                INSTANCE ?: Room.databaseBuilder(
                    context.applicationContext,
                    AgniDatabase::class.java,
                    "agni_edu.db"
                ).build().also { INSTANCE = it }
            }
        }
    }
}
