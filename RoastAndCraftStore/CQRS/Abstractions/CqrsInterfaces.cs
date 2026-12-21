namespace RoastAndCraftStore.CQRS.Abstractions;

public interface ICommand<TResult> { }

public interface ICommandHandler<in TCommand, TResult> where TCommand : ICommand<TResult>
{
    TResult Handle(TCommand command);
}

public interface IQuery<TResult> { }

public interface IQueryHandler<in TQuery, TResult> where TQuery : IQuery<TResult>
{
    TResult Handle(TQuery query);
}

public record OperationResult(bool Success, string Message);
