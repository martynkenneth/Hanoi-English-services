# Drafts

Nothing in this folder is published. `tools/build.js` only reads `data/`, so a
draft can sit here through any number of merges and deploys without appearing
on the site.

This folder exists for one reason: some businesses give their interview answers
**on condition that they approve the final draft before publication**. Writing
the article straight into `data/articles.js` would put it live at the next push,
which would break that promise.

## Publishing a draft

1. Send the business the draft and wait for written approval.
2. Keep the approval email. It is the record that consent was given.
3. Convert the draft into an entry in `data/articles.js`.
4. Delete the file from this folder.

If the business asks for changes, make them and send it again. If they go quiet
or say no, the draft stays here and never ships — their words are theirs.
