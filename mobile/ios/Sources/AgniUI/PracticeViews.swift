import SwiftUI
import AgniCore

public struct FlashcardsView: View {
    @EnvironmentObject private var model: AppModel
    @State private var revealed = false
    @State private var newFront = ""
    @State private var newBack = ""
    @State private var showComposer = false

    public var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                HStack {
                    Text("Flashcards").font(.title2.weight(.bold))
                    Spacer()
                    Text("\(model.dueCards.count) due · \(model.cards.count) total")
                        .font(.caption).foregroundStyle(.secondary)
                }
                Text("Scheduled with FSRS-6 on this device. Reviewing in flight mode counts exactly the same.")
                    .font(.subheadline).foregroundStyle(.secondary)

                if let card = model.dueCards.first {
                    AgniCard {
                        VStack(alignment: .leading, spacing: 10) {
                            Text("FRONT").font(.caption2).foregroundStyle(AgniTheme.ember)
                            Text(card.front).font(.title3.weight(.semibold))
                            if revealed {
                                Text("BACK").font(.caption2).foregroundStyle(AgniTheme.sage)
                                Text(card.back)
                            } else {
                                Text("Tap to reveal").font(.caption).foregroundStyle(.secondary)
                            }
                        }
                    }
                    .onTapGesture { revealed = true }

                    if revealed {
                        HStack(spacing: 8) {
                            ForEach([("Again", Grade.again), ("Hard", .hard), ("Good", .good), ("Easy", .easy)], id: \.0) { label, grade in
                                Button(label) {
                                    model.review(card, grade: grade)
                                    revealed = false
                                }
                                .buttonStyle(.bordered)
                                .frame(maxWidth: .infinity)
                            }
                        }
                    }
                } else {
                    AgniCard {
                        VStack(alignment: .leading, spacing: 6) {
                            Text(model.cards.isEmpty ? "No cards yet" : "Nothing due").font(.headline)
                            Text(model.cards.isEmpty
                                 ? "Add a card to start a deck."
                                 : "You are caught up. The scheduler brings cards back at the right moment.")
                                .font(.subheadline).foregroundStyle(.secondary)
                        }
                    }
                }

                Button(showComposer ? "Cancel" : "+ New card") { showComposer.toggle() }

                if showComposer {
                    AgniCard {
                        VStack(spacing: 8) {
                            TextField("Front", text: $newFront).textFieldStyle(.roundedBorder)
                            TextField("Back", text: $newBack).textFieldStyle(.roundedBorder)
                            Button("Save card") {
                                model.addCard(front: newFront, back: newBack, deckTitle: "My deck")
                                newFront = ""; newBack = ""; showComposer = false
                            }
                            .buttonStyle(.borderedProminent)
                            .disabled(newFront.isEmpty || newBack.isEmpty)
                        }
                    }
                }

                ForEach(model.cards.prefix(20)) { card in
                    AgniCard {
                        HStack {
                            VStack(alignment: .leading, spacing: 2) {
                                Text(card.front).font(.subheadline.weight(.semibold)).lineLimit(1)
                                Text(String(format: "S %.1f · D %.1f · %d reps", card.srs.stability, card.srs.difficulty, card.srs.reps))
                                    .font(.caption2).foregroundStyle(.secondary)
                            }
                            Spacer()
                            Text("\(card.srs.scheduledDays)d").font(.caption)
                        }
                    }
                }
            }
            .padding(16)
        }
        .navigationTitle("Practice")
        .navigationBarTitleDisplayMode(.inline)
    }
}

public struct NotesView: View {
    @EnvironmentObject private var model: AppModel
    @State private var query = ""
    @State private var editing: NoteDoc?
    @State private var title = ""
    @State private var body_ = ""
    @State private var composing = false

    private var filtered: [NoteDoc] {
        guard !query.isEmpty else { return model.notes }
        return model.notes.filter {
            $0.title.localizedCaseInsensitiveContains(query) || $0.content.localizedCaseInsensitiveContains(query)
        }
    }

    public var body: some View {
        VStack(spacing: 10) {
            TextField("Search notes", text: $query)
                .textFieldStyle(.roundedBorder)
                .padding(.horizontal, 16)

            if composing {
                ScrollView {
                    VStack(spacing: 10) {
                        TextField("Title", text: $title).textFieldStyle(.roundedBorder)
                        TextEditor(text: $body_)
                            .frame(minHeight: 220)
                            .overlay(RoundedRectangle(cornerRadius: 8).stroke(Color(.separator)))
                        HStack {
                            Button("Save") {
                                model.saveNote(id: editing?.id, title: title, content: body_)
                                composing = false; editing = nil; title = ""; body_ = ""
                            }
                            .buttonStyle(.borderedProminent)
                            Button("Cancel") {
                                composing = false; editing = nil; title = ""; body_ = ""
                            }
                        }
                    }
                    .padding(16)
                }
            } else {
                ScrollView {
                    VStack(spacing: 10) {
                        Button("+ New note") { composing = true }
                            .buttonStyle(.bordered)
                            .frame(maxWidth: .infinity)

                        if filtered.isEmpty {
                            AgniCard {
                                Text("No notes yet. Write one — it is saved on this device immediately and syncs later.")
                                    .font(.subheadline).foregroundStyle(.secondary)
                            }
                        }

                        ForEach(filtered) { note in
                            AgniCard {
                                VStack(alignment: .leading, spacing: 6) {
                                    Text(note.title).font(.headline)
                                    Text(note.content).font(.subheadline).foregroundStyle(.secondary).lineLimit(3)
                                    HStack {
                                        Text(note.subject).font(.caption2).foregroundStyle(AgniTheme.ember)
                                        Spacer()
                                        Button("Delete", role: .destructive) { model.deleteNote(note) }
                                            .font(.caption)
                                    }
                                }
                            }
                            .onTapGesture {
                                editing = note; title = note.title; body_ = note.content; composing = true
                            }
                        }
                    }
                    .padding(16)
                }
            }
        }
        .navigationTitle("Notes")
        .navigationBarTitleDisplayMode(.inline)
    }
}

#if DEBUG
#Preview("Flashcards") {
    NavigationStack { FlashcardsView() }.environmentObject(PreviewSupport.model())
}

#Preview("Notes") {
    NavigationStack { NotesView() }.environmentObject(PreviewSupport.model())
}
#endif
