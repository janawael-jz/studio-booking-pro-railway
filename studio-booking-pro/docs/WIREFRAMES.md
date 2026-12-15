# Low-fidelity wireframes (redraw by hand or in Figma for the report)

```
LOGIN                              STUDIOS (home)
+---------------------------+      +---------------------------------------------+
| Studio & Court   [Sign up]|      | Studio & Court  Book | My bookings   Alerts |
|---------------------------|      |---------------------------------------------|
|  Log in                   |      | [Search] [Category v] [Max price] [Sort v]  |
|  Email    [____________]  |      | +--------+ +--------+ +--------+            |
|  Password [____________]  |      | | image  | | image  | | image  |            |
|  [ Log in ]               |      | | Name   | | Name   | | Name   |            |
+---------------------------+      | | *4.5   | | *4.0   | | price  |            |
                                   | +--------+ +--------+ +--------+            |
                                   |       [Previous]  Page 1 of 3  [Next]       |
                                   +---------------------------------------------+

STUDIO DETAIL                      MY BOOKINGS
+---------------------------------+  +-------------------------------------------+
| < All studios                   |  | Show [All v]                               |
| [image]   Name, rating, price   |  | Studio | Date | Time | Price | Status | X  |
|           amenities tags        |  | ...    | ...  | ...  | ...   | conf.  |Cancel|
| Date [____]                     |  |            [Prev] Page 1 of 2 [Next]       |
| [09][10][//][12][//][14] ...    |  +-------------------------------------------+
| Summary + [Confirm booking]     |
| Reviews: form + list            |
+---------------------------------+

DASHBOARD (staff/admin)            MANAGE BOOKINGS (staff/admin)
+---------------------------------+  +-------------------------------------------+
| [Revenue][Confirmed][Cancelled] |  | [Name/email][Studio v][Status v][From][To] |
| [ Line: bookings per day      ] |  | [Clear] [Export CSV]                       |
| [Bar: revenue][Pie: category]   |  | Member | Studio | Date | Time | Status | X |
| [ Bar: busiest hours          ] |  |            [Prev] Page 1 of 5 [Next]       |
+---------------------------------+  +-------------------------------------------+
```
Other screens: Notifications (list + "mark all read"), Studios admin (form + table with Upload image), Users admin (table with role dropdown and Disable button).
