package com.evaitec.wellness.wear

import android.content.Context
import androidx.health.services.client.HealthServices
import androidx.health.services.client.MeasureCallback
import androidx.health.services.client.data.Availability
import androidx.health.services.client.data.DataPointContainer
import androidx.health.services.client.data.DataType
import androidx.health.services.client.data.DeltaDataType

/**
 * Anlik nabiz. Ham SensorManager degil Health Services: dokuman "sensor configurations ...
 * optimized for power efficiency" diyor, ham surekli ornekleme saatin pilini bitirir.
 *
 * MeasureClient bilerek yalniz ekran onde ve kullanici bakarken kayitli kalir - dokuman
 * "not intended for background capture or workout tracking" diyor ve kayitli callback
 * ornekleme hizini yukseltiyor. Surekli olcum ExerciseClient'in isi (plan Adim 5).
 */
class HeartRateMeasure(context: Context) {

    private val measureClient = HealthServices.getClient(context).measureClient
    private var callback: MeasureCallback? = null

    /**
     * @param onSample ham bpm ve orneginin acilistan beri gectigi sure (ms) - ikincisi
     *   ekrandaki ornek araligini olcmek icin, cihazin gercek frekansi belgede yazmiyor.
     */
    fun start(
        onSample: (bpm: Double, bootMs: Long) -> Unit,
        onAvailability: (String) -> Unit,
        onError: (String) -> Unit,
    ) {
        stop()
        val cb = object : MeasureCallback {
            override fun onRegistered() = onAvailability("kayitli, veri bekleniyor")

            override fun onRegistrationFailed(throwable: Throwable) {
                onError(throwable.message ?: throwable.javaClass.simpleName)
            }

            // Bilek takili degilken veri gelmez; kullanici "bozuk" sanmasin diye durum ekranda.
            override fun onAvailabilityChanged(dataType: DeltaDataType<*, *>, availability: Availability) {
                onAvailability(availability.toString())
            }

            override fun onDataReceived(data: DataPointContainer) {
                data.getData(DataType.HEART_RATE_BPM).forEach { point ->
                    onSample(point.value, point.timeDurationFromBoot.toMillis())
                }
            }
        }
        callback = cb
        measureClient.registerMeasureCallback(DataType.HEART_RATE_BPM, cb)
    }

    fun stop() {
        val cb = callback ?: return
        callback = null
        measureClient.unregisterMeasureCallbackAsync(DataType.HEART_RATE_BPM, cb)
    }
}
