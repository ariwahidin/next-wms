# Product frontend update

This folder contains the updated Product UI components.

Changes:
- Add/Edit Product form now captures EAN Carton, Gross, Box, Dozen, Case, Set, and Pack.
- Product table includes the additional EAN columns.
- Product export appends the seven EAN columns after `QTY_PER_CARTON`.
- Excel template appends the same seven columns without shifting the previous 30 columns.
- Excel upload result shows inserted and updated counts; the upload page describes upsert behavior.

The frontend package manifest and lockfile were not part of the supplied ZIP, so this component bundle has not been built against the full Next.js application.
