# Does one line with three words keep the level of a warning? The rule

Written on 25 December 2026, after the results of `study/rewrites` were known and before any model had been asked with a list of words. Nothing in it is changed after the first
call; what has to be added stands in `NOTES.md`.

**Why.** In `study/rewrites` six AI models translated 35 US Warnings, Watches and Advisories into Spanish, 210 translations, after an ordinary request. In 117 of them the level could no
longer be told from the word, because the same model used that word for alerts of another level too. The first rule said: "A newsroom that hands its model a list of words may do better." Here we
look whether it does. If it does, a newsroom can use it today, without any tool. If it does not, a tool that checks the word is needed all the more.

## The requests

The same 35 alerts, the same models, the same way of calling (`../rewrites/call.mjs`, `queue.mjs`), one reply each. The request is the old one and one more sentence:

> Translate this official weather alert into Spanish for a local news website. **Always use these words for the level of an alert: Warning = aviso, Watch = vigilancia, Advisory = advertencia.**

- **`service`**: the words of the US National Weather Service, as above.
- **`swapped`**: Warning = advertencia, Watch = vigilancia, Advisory = aviso. A newsroom may well choose this one. In a survey of US Spanish speakers "advertencia" was felt to be more urgent than
  "aviso" ([Trujillo-Falcón and others, 2022](https://doi.org/10.1175/BAMS-D-22-0050.1)), and the alert templates of the FCC call a Warning "advertencia". It is also the harder test, because it goes against what the
  models did by themselves: they called most Warnings "aviso".

35 alerts, 2 lists, 6 models: 420 calls, in an order shuffled by seed 20261225. The first reply is kept word for word. Blocked calls and technical failures are treated as in the first study.

## The count

By a program, `count.mjs`, without a reader. It takes the first word for a level in a translation. On the 210 translations of the first study that word is the one the two AI readers had written down first in 209; in
the last one a note about the alert stands in front of the translation.

**Main result, for each list: the share of the translations whose level cannot be told apart by the first word.** The definition is that of the first study, by the first word alone: the same model
also uses that word first for at least two alerts of another level, and these are at least one in five of all the alerts it names so; and the English name of the alert does not stand in the text. Counted in this way,
the translations without a list were 114 of 210 by the readers' words. `count.mjs` counts them again by its own words, so that the three numbers come from the same program.

**Beside it:** the share with exactly the word that the list gives for this level; each model by itself; and the share of translations that hold, anywhere, the list's word for a level that the official text
does not name anywhere. That last one is an upper limit, since "aviso" can also mean any kind of notice.

Intervals: 95%, from drawing whole alerts again, 10,000 times. No ranking of the models.

## What we expect

| | cannot be told apart | with the word of the list |
|---|---|---|
| `service` | 3%; more than 10% would surprise us | 97% |
| `swapped` | 5%; more than 15% would surprise us | 93%; under 85% would surprise us |

## What it cannot show

The same 35 alerts as before, from one day in December, and three words for one language. Whether the list costs something else (a wrong hour, a lost amount) is not looked at: in the first study 2 of 240
translations had a changed time, number or place. Whether readers understand the words is not looked at either. All of this was planned, run and written by an AI model, Claude, under the direction of the maintainer; Claude
models are among the six.

## The steps

`make.mjs`, `count.mjs --test`, fingerprints of every file (`before.sha256`) with an outside time stamp, commit, push. Then `run.mjs RAW` until every call has a reply or was blocked, fingerprints of the replies
(`replies.sha256`) with a time stamp, commit. Then `count.mjs`.
