package de.phomu.ui.theme

import androidx.compose.foundation.border
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import de.phomu.R

/**
 * Whether the shell runs on a television.
 *
 * WHY the value comes from a resource: the shell has one source tree and two
 * products — the telephone and the television (SHELL-104). The resource is
 * declared per flavour, so the phone build cannot read a value that does not
 * exist there.
 */
val isTelevision: Boolean
    @Composable
    get() {
        val context = LocalContext.current
        return remember(context) {
            context.resources.getBoolean(R.bool.is_television)
        }
    }

/** The width of the focus border of the ten-foot presentation. */
private val FOCUS_BORDER_WIDTH = 3.dp

/** The colour of the focus border of the ten-foot presentation. */
private val FOCUS_BORDER_COLOR = Color(0xFFFFC107)

/**
 * Draws the border of the focused element on a television.
 *
 * WHY a border and not the default indicator of the material: a television
 * is read from three metres away, and the indicator of the material is a
 * change of the colour that is too quiet at that distance
 * (docs/spec/REQUIREMENTS-PLATFORM.md, PLAT-103).
 *
 * WHY the border is only drawn on a television: the telephone is operated
 * with a finger, and a border around the pressed element would be noise.
 *
 * @param shape the shape of the border
 * @return the modifier with the border
 */
@Composable
fun Modifier.televisionFocusBorder(shape: Shape = RoundedCornerShape(12.dp)): Modifier {
    if (!isTelevision) {
        return this
    }
    var focused by remember { mutableStateOf(false) }
    return this
        .onFocusChanged { focused = it.isFocused }
        .border(
            width = if (focused) FOCUS_BORDER_WIDTH else 0.dp,
            color = FOCUS_BORDER_COLOR,
            shape = shape,
        )
}
