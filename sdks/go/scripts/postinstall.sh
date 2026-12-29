#!/bin/sh
# Refresh the system MIME database so the .cv file type the package installs
# is active at once. The tool is missing on minimal containers and headless
# servers, so a failure leaves the install in place.
update-mime-database /usr/share/mime || true
