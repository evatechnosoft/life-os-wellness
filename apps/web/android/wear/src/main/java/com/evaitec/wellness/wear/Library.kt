package com.evaitec.wellness.wear

import org.json.JSONArray
import org.json.JSONObject

/** assets/library.json (ureten lib/watchLibrary.ts): butun hareketler, bir bolgeye bir de alete gore. Saf, JUnit ile sinanir. */
class Library(json: String) {
    class Group(val name: String, val items: List<PlanItem>)

    private val root = JSONObject(json)
    private val moves: Map<String, PlanItem> = root.getJSONArray("moves").let { a ->
        List(a.length()) { a.getJSONObject(it) }.associate { o ->
            val id = o.getString("id")
            id to PlanItem(id, o.getString("name"), 0, null, primary = o.getJSONArray("primary").strings(), secondary = o.getJSONArray("secondary").strings())
        }
    }
    val regions = groups("region")
    val gear = groups("gear")

    private fun groups(key: String): List<Group> = root.getJSONArray(key).let { a ->
        List(a.length()) { a.getJSONArray(it) }.map { g -> Group(g.getString(0), g.getJSONArray(1).strings().mapNotNull(moves::get)) }
    }

    private fun JSONArray.strings(): List<String> = List(length()) { getString(it) }
}
