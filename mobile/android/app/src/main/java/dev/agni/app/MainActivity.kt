package dev.agni.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.runtime.remember
import androidx.lifecycle.viewmodel.compose.viewModel
import dev.agni.app.ui.AgniRoot
import dev.agni.app.ui.AgniViewModel
import dev.agni.app.ui.theme.AgniTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            AgniTheme {
                val vm: AgniViewModel = viewModel(factory = AgniViewModel.factory(application))
                val app = remember { application as AgniApplication }
                AgniRoot(vm = vm, app = app)
            }
        }
    }
}
