package com.evaitec.wellness.wear

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File

class SessionTest {

    private val plan = listOf(
        PlanItem("Leg_Press", "Leg press", sets = 2, lastKg = 35.0),
        PlanItem("Butterfly", "Butterfly", sets = 1, lastKg = null),
    )

    @Test
    fun `sets advance then exercises advance then done`() {
        val s = Session(plan)
        assertEquals("Leg_Press", s.current?.id)
        assertEquals(1, s.setNo)
        assertTrue(s.next())
        assertEquals(2, s.setNo)
        assertTrue(s.next())
        assertEquals("Butterfly", s.current?.id)
        assertEquals(1, s.setNo)
        assertFalse(s.next())
        assertTrue(s.done)
        assertNull(s.current)
        assertFalse(s.next())
    }

    @Test
    fun `rep goes up holds and comes back, a circling move wraps`() {
        assertEquals(0f, Rep.at(0f, loop = false), 1e-3f)
        assertEquals(1f, Rep.at(1.7f, loop = false), 1e-3f)
        assertEquals(0.5f, Rep.at(3f, loop = false), 1e-3f)
        assertEquals(0f, Rep.at(Rep.SECONDS - 0.1f, loop = false), 1e-3f)
        assertEquals(0.5f, Rep.at(3.9f, loop = true), 1e-3f)
    }

    @Test
    fun `rest counts down to zero and never below`() {
        assertEquals(90, Session.restRemainingSec(0, 0, 90))
        assertEquals(60, Session.restRemainingSec(0, 30_000, 90))
        assertEquals(0, Session.restRemainingSec(0, 90_000, 90))
        assertEquals(0, Session.restRemainingSec(0, 500_000, 90))
        assertEquals(30, Session.restRemainingSec(0, 90_000, 120))
    }

    @Test
    fun `rest kind follows what comes next`() {
        fun item(id: String, vararg muscles: String) = PlanItem(id, id, 2, null, primary = muscles.toList())
        val leg = item("Leg_Extensions", "quadriceps")
        assertEquals(Rest.SET, Rest.between(leg, leg))
        assertEquals(Rest.MOVE, Rest.between(leg, item("Thigh_Abductor", "abductors")))
        assertEquals(Rest.MOVE, Rest.between(item("Curl", "biceps"), item("Pushdown", "triceps")))
        assertEquals(Rest.REGION, Rest.between(leg, item("Butterfly", "chest")))
        assertEquals(Rest.REGION, Rest.between(item("Press", "shoulders"), item("Butterfly", "chest")))
        assertEquals(Rest.MOVE, Rest.between(leg, item("Bilinmeyen")))
    }

    @Test
    fun `kg and reps changes carry to the next sets of the same exercise only`() {
        val s = Session(plan)
        s.addKg(2)
        s.addReps(-2)
        assertEquals(40.0, s.kg!!, 0.0)
        s.next()
        assertEquals(40.0, s.kg!!, 0.0)
        assertEquals(10, s.reps)
        s.next()
        assertNull(s.kg)
        assertEquals(12, s.reps)
        s.addKg(-1)
        assertNull(s.kg)
        s.addKg(1)
        assertEquals(2.5, s.kg!!, 0.0)
        s.next()
        assertNull(s.kg)
        val ramp = Session(listOf(PlanItem("Row", "Row", 2, 35.0, listOf(25.0, 30.0))))
        ramp.addKg(1)
        ramp.next()
        assertEquals(32.5, ramp.kg!!, 0.0)
    }

    @Test
    fun `picking a muscle jumps and nothing is left behind`() {
        val s = Session(
            listOf(
                PlanItem("Leg", "Leg", 2, null, primary = listOf("quadriceps"), secondary = listOf("glutes")),
                PlanItem("Fly", "Fly", 1, null, primary = listOf("chest")),
            ),
        )
        s.next()
        assertTrue(s.selectMuscle("chest"))
        assertEquals("Fly", s.current?.id)
        s.next()
        assertEquals("Leg", s.current?.id)
        assertEquals(2, s.setNo)
        assertTrue(s.selectMuscle("glutes"))
        assertFalse(s.selectMuscle("neck"))
        assertEquals("Leg", s.current?.id)
    }

    @Test
    fun `reopened app continues where it stopped`() {
        val s = Session(plan)
        s.next(); s.next()
        val again = Session(plan, s.progress())
        assertEquals("Butterfly", again.current?.id)
        assertEquals(2, again.doneSets)
        assertEquals("Leg_Press", Session(plan, "bozuk,=,Leg_Press=x").current?.id)
        assertTrue(Session(emptyList()).done)
    }

    @Test
    fun `figure picks the side where the muscle shows`() {
        val map = FigureMap(File("src/main/assets/figure/figure.json").readText())
        assertEquals(FigureMap.BACK, map.sideOf(listOf("lats")))
        assertEquals(FigureMap.FRONT, map.sideOf(listOf("chest")))
        assertEquals(FigureMap.FRONT, map.sideOf(listOf("shoulders")))
        assertEquals(FigureMap.FRONT, map.sideOf(emptyList()))
        assertNull(map.boxOf(FigureMap.FRONT, listOf("lats")))
        val one = map.boxOf(FigureMap.FRONT, listOf("chest"))!!
        val both = map.boxOf(FigureMap.FRONT, listOf("chest", "quadriceps"))!!
        assertTrue(both.bottom > one.bottom && both.top == one.top)
    }

    @Test
    fun `ramp sets weight per set and extends set count`() {
        val ramp = PlanItem("Row", "Row", sets = 2, lastKg = 35.0, kgs = listOf(25.0, 30.0, 35.0))
        assertEquals(3, ramp.totalSets)
        assertEquals(25.0, ramp.targetKg(1)!!, 0.0)
        assertEquals(35.0, ramp.targetKg(3)!!, 0.0)
        assertEquals(35.0, ramp.targetKg(4)!!, 0.0)
        assertEquals(40.0, PlanItem("x", "x", 2, 40.0).targetKg(2)!!, 0.0)
    }

    @Test
    fun `skip previous stop and done count`() {
        val s = Session(plan + PlanItem("Row", "Row", sets = 2, lastKg = null, kgs = listOf(25.0, 30.0, 35.0)))
        assertEquals(6, s.totalSets)
        s.next()
        assertEquals(1, s.doneSets)
        s.skip()
        assertEquals("Butterfly", s.current?.id)
        assertEquals(1, s.setNo)
        s.previous()
        assertEquals("Leg_Press", s.current?.id)
        s.previous()
        assertEquals("Leg_Press", s.current?.id)
        s.skip(); s.skip()
        assertEquals("Row", s.current?.id)
        s.stop()
        assertTrue(s.done)
        assertEquals(1, s.doneSets)
        s.previous()
        assertEquals("Row", s.current?.id)
        s.skip()
        assertTrue(s.done)
        s.skip()
        assertTrue(s.done)
    }

    @Test
    fun `figure turns the short way and every angle has a frame`() {
        val map = FigureMap(File("src/main/assets/figure/figure.json").readText())
        assertEquals(180f, FigureMap.angleOf(FigureMap.BACK, 40f))
        assertEquals(-180f, FigureMap.angleOf(FigureMap.BACK, -40f))
        assertEquals(360f, FigureMap.angleOf(FigureMap.FRONT, 200f))
        assertEquals(FigureMap.BACK, FigureMap.facing(-200f))
        assertEquals(map.stepAt(180f), map.stepAt(-180f))
        assertEquals(0, map.stepAt(359f))
        assertEquals("kanat", map.nameOf("lats"))
    }

    @Test
    fun `library lists every move by region and by gear, each with a clip`() {
        val lib = Library(File("src/main/assets/library.json").readText())
        val ids = lib.regions.flatMap { it.items }.map { it.id }.toSet()
        assertEquals(ids, lib.gear.flatMap { it.items }.map { it.id }.toSet())
        assertEquals(emptyList<String>(), ids.filter { !File("src/main/assets/moves/$it.mp4").exists() })
    }
}
