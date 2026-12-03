# School Manager (new Supabase project)

1. Supabase > SQL Editor: paste and run `supabase_setup.sql`.
2. Supabase > Authentication: enable Email sign-in (turn off "Confirm email" if you want instant login).
3. Edit `config.js`: put your new project URL and publishable key.
4. Host the folder (GitHub Pages, Netlify, etc.) or open `index.html` through a local web server.
   Add the site URL under Authentication > URL Configuration.

Sign in uses email + password with "Forgot Password?" email reset.

Sections: Dashboard, School subjects, School information, Manage classes, Lesson time table, Class list,
Students attendance, Subject templates, Download master template, Annual/Cumulative, Automatic comments,
Promotion, Upload template & generate reports, Publish results (+ public `result-checker.html`).
No subscription, staff accounts, fees or report allowance. Generated reports are recorded in `generated_reports`.
