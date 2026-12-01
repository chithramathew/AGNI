package dev.agni.app.data.local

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
import androidx.room.Transaction
import kotlinx.coroutines.flow.Flow

/**
 * AGNI stores learner data as JSON documents, mirroring the web app's IndexedDB
 * document store and the Firestore layout. One table keeps every collection on
 * the same code path, so a new feature never needs a schema migration here —
 * only a new `SyncCollection` value in the shared contract.
 */
@Entity(tableName = "documents", primaryKeys = ["collection", "docId"])
data class DocumentEntity(
    val collection: String,
    val docId: String,
    val json: String,
    val updatedAt: String,
    val deleted: Boolean = false,
    val dirty: Boolean = true,
)

@Entity(tableName = "outbox")
data class OutboxEntity(
    @PrimaryKey val opId: String,
    val collection: String,
    val docId: String,
    val kind: String,
    val payloadJson: String?,
    val baseUpdatedAt: String?,
    val createdAt: Long,
    val deviceId: String,
    val tries: Int = 0,
    val nextAttemptAt: Long = 0,
    val dead: Boolean = false,
)

@Entity(tableName = "meta")
data class MetaEntity(@PrimaryKey val key: String, val value: String)

@Dao
interface DocumentDao {
    @Query("SELECT * FROM documents WHERE collection = :collection AND deleted = 0")
    fun observe(collection: String): Flow<List<DocumentEntity>>

    @Query("SELECT * FROM documents WHERE collection = :collection AND docId = :docId LIMIT 1")
    suspend fun get(collection: String, docId: String): DocumentEntity?

    @Query("SELECT * FROM documents WHERE collection = :collection AND deleted = 0")
    suspend fun all(collection: String): List<DocumentEntity>

    @Query("SELECT COUNT(*) FROM documents WHERE collection = :collection AND deleted = 0")
    fun count(collection: String): Flow<Int>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsert(document: DocumentEntity)

    @Query("UPDATE documents SET dirty = 0 WHERE collection = :collection AND docId = :docId")
    suspend fun markClean(collection: String, docId: String)

    @Query("DELETE FROM documents")
    suspend fun wipe()
}

@Dao
interface OutboxDao {
    @Query("SELECT * FROM outbox ORDER BY createdAt ASC")
    fun observeAll(): Flow<List<OutboxEntity>>

    @Query("SELECT * FROM outbox WHERE dead = 0 AND nextAttemptAt <= :now ORDER BY createdAt ASC LIMIT :limit")
    suspend fun ready(now: Long, limit: Int): List<OutboxEntity>

    @Query("SELECT * FROM outbox ORDER BY createdAt ASC")
    suspend fun all(): List<OutboxEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun put(op: OutboxEntity)

    @Query("DELETE FROM outbox WHERE opId = :opId")
    suspend fun remove(opId: String)

    @Query("SELECT COUNT(*) FROM outbox WHERE dead = 1")
    fun deadCount(): Flow<Int>

    @Query("SELECT COUNT(*) FROM outbox")
    fun pendingCount(): Flow<Int>

    @Query("DELETE FROM outbox")
    suspend fun wipe()
}

@Dao
interface MetaDao {
    @Query("SELECT value FROM meta WHERE key = :key LIMIT 1")
    suspend fun get(key: String): String?

    @Query("SELECT value FROM meta WHERE key = :key LIMIT 1")
    fun observe(key: String): Flow<String?>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun put(meta: MetaEntity)

    @Query("DELETE FROM meta")
    suspend fun wipe()
}

@Database(
    entities = [DocumentEntity::class, OutboxEntity::class, MetaEntity::class],
    version = 1,
    exportSchema = true,
)
abstract class AgniDatabase : RoomDatabase() {
    abstract fun documents(): DocumentDao
    abstract fun outbox(): OutboxDao
    abstract fun meta(): MetaDao

    companion object {
        fun build(context: Context): AgniDatabase =
            Room.databaseBuilder(context, AgniDatabase::class.java, "agni.db")
                .fallbackToDestructiveMigrationOnDowngrade()
                .build()
    }
}

/** Writes the document and its outbox entry in one transaction: never a doc without a queued write. */
@Transaction
suspend fun AgniDatabase.commitDocument(document: DocumentEntity, op: OutboxEntity) {
    documents().upsert(document)
    outbox().put(op)
}
