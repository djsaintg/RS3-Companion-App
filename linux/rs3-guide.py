#!/usr/bin/env python3
"""RS3 Complete Guide as a desktop app (GTK4 + WebKit).

Opens the offline single-file build (dist/index.html) in its own window.
If there's no build yet, it opens the live GitHub Pages copy instead.
Links that leave the guide (wiki pages opened in a new tab) go to your browser.
"""
import os
import sys

import gi

gi.require_version("Gtk", "4.0")
gi.require_version("WebKit", "6.0")
from gi.repository import Gio, Gtk, WebKit  # noqa: E402

APP_ID = "io.github.djsaintg.RS3Guide"
REPO = os.path.dirname(os.path.dirname(os.path.realpath(__file__)))
LOCAL = os.path.join(REPO, "dist", "index.html")
LIVE = "https://djsaintg.github.io/RS3-Companion-App/"


def on_create(view, action):
    # target="_blank" links: hand them to the default browser
    uri = action.get_request().get_uri()
    if uri:
        Gio.AppInfo.launch_default_for_uri(uri, None)
    return None


def on_activate(app):
    if app.get_windows():
        app.get_windows()[0].present()
        return
    win = Gtk.ApplicationWindow(application=app, title="RS3 Complete Guide")
    win.set_default_size(1280, 900)
    view = WebKit.WebView()
    view.connect("create", on_create)
    win.set_child(view)
    if os.path.isfile(LOCAL):
        view.load_uri("file://" + LOCAL)
    else:
        view.load_uri(LIVE)
    win.present()


def main():
    app = Gtk.Application(application_id=APP_ID)
    app.connect("activate", on_activate)
    return app.run(sys.argv)


if __name__ == "__main__":
    sys.exit(main())
