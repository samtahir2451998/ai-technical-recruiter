using Aitr.Modules.Assessments.Engine;
using Aitr.SharedKernel.Candidates;
using Microsoft.AspNetCore.SignalR;

namespace Aitr.Modules.Assessments;

/// <summary>
/// P04-08 live updates for the candidate's open page. Carries no data — only "changed" — so nothing leaks through it;
/// the page reloads its state from the API, which applies every check. Candidate cookie only (policy set where it is mapped);
/// the session is re-validated on connect, and the connection joins only its own invitation's group.
/// </summary>
internal sealed class AssessmentHub(ICandidateSessionValidator validator) : Hub
{
    public override async Task OnConnectedAsync()
    {
        var access = Context.User is { } user ? await validator.ValidateAsync(user, Context.ConnectionAborted) : null;
        if (access is null)
        {
            Context.Abort();
            return;
        }
        await Groups.AddToGroupAsync(Context.ConnectionId, AssessmentNotifier.GroupFor(access.InvitationId), Context.ConnectionAborted);
        await base.OnConnectedAsync();
    }
}
