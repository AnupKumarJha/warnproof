# One line with three words

25 December 2026. In the [first study](../rewrites/REPORT.md) six AI models translated US weather alerts into Spanish, and in more than half of the translations a Warning could no longer be told from an Advisory. Here the same models got the same
35 alerts again, with one more sentence in the request. The [rule](RULE.md) and what we expected were time-stamped before the first call.

## What came out

The sentence:

> Always use these words for the level of an alert: Warning = aviso, Watch = vigilancia, Advisory = advertencia.

|                                                   | the level cannot be told apart | exactly the word that was asked for |
| ------------------------------------------------- | ------------------------------ | ----------------------------------- |
| without the sentence                              | **112 of 210**, 53% (45 to 61%)  |                                     |
| with it, the words of the US Weather Service      | **1 of 210**, 0.5% (0 to 1.4%)   | 208 of 210                          |
| with it, Warning = advertencia, Advisory = aviso  | **0 of 210** (0 to 8.6%)         | 209 of 210                          |

The three numbers come from the same program, by the first word for the level. (Two AI readers who looked at every such word had counted 117 without the sentence.)

**It worked with all six models, and as well with the list that goes against their habit.** Without a list they call most Warnings "aviso"; told to write "advertencia", they do. We had expected 3% and 5% that could not be told apart, and 97% and 93%
with the word of the list. It was better than that both times.

The three that did not begin with the word of the list: one had a note to the editor in front of the translation, one put both words into its heading, and one, `gpt-6-luna`, really called a Low Water Advisory "aviso".

In 17 of the 420 the word for another level stands somewhere too, though the official text names no such level. We looked at all 17: in 15 it stands only in the model's notes to the editor, one is the heading with both words, and one is a real slip that the
first word does not show: `gpt-6-luna` begins a Hazardous Seas Warning rightly with "aviso" and further down calls the Gale Warning in the same text "advertencia". So with the sentence there were two wrong words in 420 translations that we know of, both by the same model.

## What a newsroom can do with it

- **Put the sentence into the request, or the three words into the glossary of the translation program.** It costs nothing and needs no tool.
- **Decide on the words first.** The models follow the list whatever it says. The US National Weather Service writes "aviso" for a Warning; the alert templates of the FCC write "advertencia" for most Warnings. In a survey of Spanish speakers in the United States "advertencia"
  was felt to be the more urgent of the two ([Trujillo-Falcón and others, 2022](https://doi.org/10.1175/BAMS-D-22-0050.1)). Take the words your readers get from the Service or from your station, and keep to them.
- **Say once what they mean**, for instance "aviso: tome medidas ahora".

## What others have found

We looked for this after our own count, and have read the summaries of these papers, not the papers.

- The US Weather Service translates some of its products with an AI system that was trained on its words ([Trujillo-Falcón and others, 2026](https://arxiv.org/abs/2510.14369)). Its [page](https://www.weather.gov/translate) calls them experimental and covers some of the offices. We
  did not test that system. Ours are general models, which anybody can ask.
- For an earthquake instruction in Chinese and Spanish, a request written for the purpose made the translations easier to understand and to act on, and the authors still want a person to revise them ([Ayvazan, Pym and Hao, 2026](https://arxiv.org/abs/2610.08601)).
- In surveys of 14,341 people in the United States, Spanish speakers were less likely than English speakers to receive, understand and act on tornado warnings ([Gaviria Pabón and others, 2025](https://doi.org/10.1175/BAMS-D-24-0199.1)).

## What it does not show

The same 35 alerts, one day, one language, one reply each. We did not look at whether the sentence makes something else worse, and no reader, human or AI, has read these 420 translations; the counting is a program's, whose first word was the readers' first word in 209 of the 210
translations of the first study. We do not know what readers understand by the words. And translation programs that are no chat model, such as DeepL, were not tried.

We also used the 420 translations to test the rules of this repository on texts they had not seen. They marked 7: one real slip and six for nothing ([NOTES.md](NOTES.md)).

**No person has checked any of this.** The study was planned, run and written by Claude, an AI model, under the direction of the maintainer, Anup Kumar Jha. Claude models are among the six.

`node count.mjs` counts again from `replies`. `before.sha256` and `replies.sha256` hold the fingerprints, each with an outside time stamp by DigiCert.
