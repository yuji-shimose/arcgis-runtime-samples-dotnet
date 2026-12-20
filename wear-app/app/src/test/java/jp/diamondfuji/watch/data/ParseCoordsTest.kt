package jp.diamondfuji.watch.data

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class ParseCoordsTest {
    @Test fun latLon() = assertEquals(Triple(35.3443, 138.5613, null), Repo.parseCoords("35.3443, 138.5613"))
    @Test fun fullWidthComma() = assertEquals(Triple(35.3443, 138.5613, null), Repo.parseCoords("35.3443，138.5613"))
    @Test fun withHeight() = assertEquals(Triple(35.3443, 138.5613, 700.0), Repo.parseCoords("35.3443 138.5613 700"))
    @Test fun swapped() = assertEquals(Triple(35.3443, 138.5613, null), Repo.parseCoords("138.5613, 35.3443"))
    @Test fun outsideJapan() = assertNull(Repo.parseCoords("48.85, 2.35"))
    @Test fun notNumbers() = assertNull(Repo.parseCoords("富士山"))
}
