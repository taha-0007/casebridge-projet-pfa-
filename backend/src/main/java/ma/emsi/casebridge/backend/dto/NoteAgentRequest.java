package ma.emsi.casebridge.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record NoteAgentRequest(
        @NotBlank(message = "La note est obligatoire")
        @Size(max = 1000, message = "La note ne doit pas dépasser 1000 caractères")
        String commentaire) {
}
